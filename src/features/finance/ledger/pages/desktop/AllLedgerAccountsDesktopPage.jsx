import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Wallet,
  Scale,
  Landmark,
  Search,
  Plus,
  RefreshCw,
  RotateCcw,
  Eye,
  Pencil,
  Trash2,
  ChevronRight,
  Layers,
  Lock,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccount from "@/features/finance/chart-of-accounts/accounts/hooks/useAccount";
import useAccountGroup from "@/features/finance/chart-of-accounts/account-groups/hooks/useAccountGroup";
import { AccountDialog } from "@/features/finance/chart-of-accounts/accounts/components/AccountDialog";
import AccountBalanceDetailsDialog from "@/features/finance/account-balances/components/AccountBalanceDetailsDialog";
import { CompanyFilterSelect, CompanyBadge } from "@/components/shared";
import {
  UIButton,
  UIIconButton,
  UIInput,
  UISelect,
  UIBadge,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIConfirmDialog,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import PyramidStatCards from "../../components/PyramidStatCards";
import PyramidTableShell from "../../components/PyramidTableShell";
import {
  ACCOUNT_NATURES,
  ACCOUNT_NATURE_META,
  normalizeAccountNature,
  getAccountNatureMeta,
  formatStandingType,
  resolveEntityId,
} from "../../constants/accountNatureMeta";

const NATURE_FILTER_OPTIONS = [
  { label: "All Natures", value: "ALL" },
  ...ACCOUNT_NATURES.map((nat) => ({
    label: ACCOUNT_NATURE_META[nat].label,
    value: nat,
  })),
];

const BALANCE_TYPE_OPTIONS = [
  { label: "All Balances", value: "all" },
  { label: "Debit (Dr)", value: "dr" },
  { label: "Credit (Cr)", value: "cr" },
];

const PAGE_LIMIT = 10;

const AllLedgerAccountsDesktopPage = () => {
  const navigate = useNavigate();
  const scrollContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();

  const {
    allLedgerAccounts = [],
    allAccountsTotal = 0,
    allAccountsPage = 1,
    allAccountsHasMore = false,
    allAccountsIsLoadingMore = false,
    allAccountsSummary = {},
    getAllAccountsStatus,
    getAllLedgerAccounts,
  } = useLedger();

  const { createAccount, updateAccount, deleteAccount } = useAccount();
  const { accountGroups = [], getAccountGroups } = useAccountGroup();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [natureFilter, setNatureFilter] = useState("ALL");
  const [balanceTypeFilter, setBalanceTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("accountName");
  const [sortOrder, setSortOrder] = useState("asc");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [balanceDialogAccountId, setBalanceDialogAccountId] = useState(null);
  const [accountDialogState, setAccountDialogState] = useState({
    isOpen: false,
    mode: "create",
    accountData: null,
  });
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    accountId: null,
    accountName: "",
    isDeleting: false,
  });

  const queryCompanyId = companyFilter.queryCompanyId;
  const hasCompanyContext = companyFilter.hasCompanyContext;
  const showCompanyBadges = companyFilter.showCompanyBadges;
  const branchId = currentBranch?._id;
  const targetDeleteId = deleteConfirm.accountId;
  const targetDeleteName = deleteConfirm.accountName;

  const canCreateAccount = hasCompanyContext && can("account:create");
  const canUpdateAccount = hasCompanyContext && can("account:update");
  const canDeleteAccount = hasCompanyContext && can("account:delete");

  const fetchAllAccountsPage = useCallback(
    async (pageNum = 1, append = false) => {
      try {
        await getAllLedgerAccounts({
          page: pageNum,
          limit: PAGE_LIMIT,
          append,
          search: searchQuery || undefined,
          nature: natureFilter !== "ALL" ? natureFilter : undefined,
          balanceType: balanceTypeFilter !== "all" ? balanceTypeFilter : undefined,
          sortBy,
          sortOrder,
          companyId: queryCompanyId,
          branchId,
        });
        if (!append && scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      } catch (err) {
        if (!append) {
          uiToast.error(
            "Failed to Load Ledger Accounts",
            typeof err === "string" ? err : undefined,
          );
        }
      }
    },
    [
      getAllLedgerAccounts,
      searchQuery,
      natureFilter,
      balanceTypeFilter,
      sortBy,
      sortOrder,
      queryCompanyId,
      branchId,
    ],
  );

  useEffect(() => {
    fetchAllAccountsPage(1, false);
  }, [fetchAllAccountsPage]);

  const handleLoadMore = useCallback(() => {
    if (!allAccountsHasMore || allAccountsIsLoadingMore) return;
    fetchAllAccountsPage((allAccountsPage || 1) + 1, true);
  }, [
    allAccountsHasMore,
    allAccountsIsLoadingMore,
    allAccountsPage,
    fetchAllAccountsPage,
  ]);

  const ensureDialogGroupsLoaded = useCallback(() => {
    if (!hasCompanyContext) return;
    getAccountGroups({ all: true }).catch(() => {});
  }, [hasCompanyContext, getAccountGroups]);

  const isLoading = getAllAccountsStatus === API_STATUS.LOADING;
  const isInitialError =
    getAllAccountsStatus === API_STATUS.ERROR && allLedgerAccounts.length === 0;

  const activeNatureMeta =
    natureFilter !== "ALL" ? getAccountNatureMeta(natureFilter) : null;

  const statCards = useMemo(() => {
    const netStanding = formatStandingType(allAccountsSummary.netBalanceType);
    const drCount = allAccountsSummary.drCount ?? 0;
    const crCount = allAccountsSummary.crCount ?? 0;

    return [
      {
        key: "accounts",
        title: activeNatureMeta
          ? `${activeNatureMeta.label} Accounts`
          : "All Ledger Accounts",
        value: allAccountsSummary.totalAccounts ?? allAccountsTotal ?? 0,
        subtitle: `${allAccountsSummary.activeAccounts ?? 0} active · zero-balance included`,
        icon: BookOpen,
        color: activeNatureMeta ? activeNatureMeta.statColor : "primary",
      },
      {
        key: "debit",
        title: "Total Debit (Dr)",
        value: formatCurrency(allAccountsSummary.totalDebit ?? 0),
        subtitle: `${drCount} debit-standing accounts`,
        icon: Wallet,
        color: "info",
      },
      {
        key: "credit",
        title: "Total Credit (Cr)",
        value: formatCurrency(allAccountsSummary.totalCredit ?? 0),
        subtitle: `${crCount} credit-standing accounts`,
        icon: Landmark,
        color: "warning",
      },
      {
        key: "net",
        title: `Net Standing (${netStanding})`,
        value: formatCurrency(allAccountsSummary.netBalance ?? 0),
        subtitle: activeNatureMeta
          ? `${activeNatureMeta.label} ledger scope`
          : "Across all 5 accounting natures",
        icon: Scale,
        color: netStanding === "DR" ? "success" : "purple",
      },
    ];
  }, [allAccountsSummary, allAccountsTotal, activeNatureMeta]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(
        field === "accountName" ||
          field === "accountCode" ||
          field === "accountNature"
          ? "asc"
          : "desc",
      );
    }
  };

  const handleOpenAccountDialog = (mode, accountData = null) => {
    ensureDialogGroupsLoaded();
    setAccountDialogState({ isOpen: true, mode, accountData });
  };

  const handleRequestDelete = (acc) => {
    setDeleteConfirm({
      isOpen: true,
      accountId: acc._id,
      accountName: acc.accountName,
      isDeleting: false,
    });
  };

  const handleConfirmDelete = useCallback(async () => {
    if (!targetDeleteId) return;
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      await deleteAccount(targetDeleteId);
      uiToast.success(
        "Account Deleted",
        `${targetDeleteName} has been removed.`,
      );
      setDeleteConfirm({
        isOpen: false,
        accountId: null,
        accountName: "",
        isDeleting: false,
      });
      fetchAllAccountsPage(1, false);
    } catch (err) {
      uiToast.error(
        "Delete Failed",
        typeof err === "string" ? err : "Could not delete account.",
      );
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  }, [targetDeleteId, targetDeleteName, deleteAccount, fetchAllAccountsPage]);

  const handleResetFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setNatureFilter("ALL");
    setBalanceTypeFilter("all");
  };

  const hasFilters = Boolean(
    searchInput ||
      searchQuery ||
      natureFilter !== "ALL" ||
      balanceTypeFilter !== "all",
  );

  const navigateToStatement = (acc) => {
    const targetNature =
      normalizeAccountNature(acc.accountNature || acc.accountGroupId?.nature) ||
      "ASSET";
    const targetGroupId = resolveEntityId(acc.accountGroupId) || "all";
    navigate(
      `${ROUTES.LEDGER}/${targetNature}/groups/${targetGroupId}/accounts/${acc._id}`,
      {
        state: {
          account: acc,
          group:
            typeof acc.accountGroupId === "object" ? acc.accountGroupId : null,
          backTo: ROUTES.LEDGER_ACCOUNTS,
        },
      },
    );
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <PyramidStatCards
        cards={statCards}
        isLoading={isLoading && allLedgerAccounts.length === 0}
      />

      {/* ── 2. Streamlined Single-Row Filter Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="flex-1 min-w-[230px] sm:min-w-[270px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any ledger by name, code, or group (e.g. Axis Bank, Cash, GST)..."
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
          className="w-[165px] sm:w-[185px]"
        />

        <div className="w-[140px] sm:w-[155px]">
          <UISelect
            value={natureFilter}
            onChange={(val) => setNatureFilter(val || "ALL")}
            options={NATURE_FILTER_OPTIONS}
            placeholder="All Natures"
            size="md"
          />
        </div>

        <div className="w-[135px] sm:w-[150px]">
          <UISelect
            value={balanceTypeFilter}
            onChange={(val) => setBalanceTypeFilter(val || "all")}
            options={BALANCE_TYPE_OPTIONS}
            placeholder="All Balances"
            size="md"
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
            onClick={() => fetchAllAccountsPage(1, false)}
            className="h-10 w-10 p-0 text-text-muted hover:text-text cursor-pointer"
            title="Refresh all ledger accounts"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          <UIButton
            type="button"
            variant="outline"
            size="md"
            startIcon={<Layers className="size-4" />}
            onClick={() => navigate(ROUTES.LEDGER)}
            className="h-10 px-3 text-xs font-medium shrink-0"
            title="Switch to 4-tier Pyramid Hierarchy view"
          >
            Hierarchy View
          </UIButton>

          {canCreateAccount && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-4" />}
              onClick={() => handleOpenAccountDialog("create", null)}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs shrink-0"
            >
              Add Account
            </UIButton>
          )}
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <PyramidTableShell
        scrollContainerRef={scrollContainerRef}
        onLoadMore={handleLoadMore}
        hasMore={allAccountsHasMore}
        isLoading={isLoading && allLedgerAccounts.length === 0}
        isLoadingMore={allAccountsIsLoadingMore}
        total={allAccountsTotal}
        loadedCount={allLedgerAccounts.length}
        entityLabel="ledger accounts"
      >
        <UITableHeader
          sticky
          className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
        >
          <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt h-10">
            <UITableHead
              sticky
              sortable
              sortDirection={sortBy === "accountName" ? sortOrder : null}
              onSort={() => handleSort("accountName")}
              className="min-w-[230px]"
            >
              Account Name
            </UITableHead>
            <UITableHead
              sticky
              sortable
              sortDirection={sortBy === "accountNature" ? sortOrder : null}
              onSort={() => handleSort("accountNature")}
              className="min-w-[175px]"
            >
              Nature &amp; Group
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[120px]">
              Opening (₹)
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "debitTotal" ? sortOrder : null}
              onSort={() => handleSort("debitTotal")}
              className="min-w-[120px]"
            >
              Total Debit
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "creditTotal" ? sortOrder : null}
              onSort={() => handleSort("creditTotal")}
              className="min-w-[120px]"
            >
              Total Credit
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "balance" ? sortOrder : null}
              onSort={() => handleSort("balance")}
              className="min-w-[150px]"
            >
              Closing Balance
            </UITableHead>
            <UITableHead sticky align="right" className="w-[125px]">
              Actions
            </UITableHead>
          </UITableRow>
        </UITableHeader>

        <UITableBody>
          {isLoading && allLedgerAccounts.length === 0 ? (
            <UITableLoading colSpan={7} rows={8} />
          ) : isInitialError ? (
            <UITableEmpty
              colSpan={7}
              title="Could not load ledger accounts"
              description="Refresh the page or verify your active company scope."
              action={
                <UIButton
                  size="sm"
                  variant="primary"
                  startIcon={<RefreshCw className="size-4" />}
                  onClick={() => fetchAllAccountsPage(1, false)}
                >
                  Retry
                </UIButton>
              }
            />
          ) : allLedgerAccounts.length === 0 ? (
            <UITableEmpty
              colSpan={7}
              title="No matching ledger accounts found"
              description={
                hasFilters
                  ? "No accounts matched your current search or nature filter. Reset filters to view all ledgers."
                  : "Create your first chart of accounts ledger to see live balances across your company."
              }
              action={
                hasFilters ? (
                  <UIButton
                    size="sm"
                    variant="outline"
                    onClick={handleResetFilters}
                  >
                    Reset Filters
                  </UIButton>
                ) : canCreateAccount ? (
                  <UIButton
                    size="sm"
                    variant="primary"
                    startIcon={<Plus className="size-4" />}
                    onClick={() => handleOpenAccountDialog("create", null)}
                  >
                    Create Account
                  </UIButton>
                ) : null
              }
            />
          ) : (
            allLedgerAccounts.map((acc) => {
              const standing = formatStandingType(acc.balanceType);
              const openingStanding = formatStandingType(
                acc.openingBalanceType,
              );
              const accNature =
                normalizeAccountNature(
                  acc.accountNature || acc.accountGroupId?.nature,
                ) || "ASSET";
              const accNatureMeta = getAccountNatureMeta(accNature);
              const accGroupName =
                typeof acc.accountGroupId === "object"
                  ? acc.accountGroupId?.groupName
                  : null;
              const accGroupId = resolveEntityId(acc.accountGroupId);
              const hasZeroActivity =
                Number(acc.debitTotal || 0) === 0 &&
                Number(acc.creditTotal || 0) === 0 &&
                Number(acc.balance || 0) === 0;

              return (
                <UITableRow
                  key={acc._id}
                  onClick={() => navigateToStatement(acc)}
                  className="group cursor-pointer transition-colors hover:bg-surface-hover/70 border-b border-border/60 last:border-b-0"
                >
                  <UITableCell className="py-2.5 px-3.5">
                    <div className="flex flex-col items-start gap-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0 w-full">
                        <span className="font-semibold text-xs sm:text-sm text-text group-hover:text-primary transition-colors truncate">
                          {acc.accountName}
                        </span>
                        {showCompanyBadges && (
                          <CompanyBadge company={acc.companyId} />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11px] font-medium text-text-muted">
                          {acc.accountCode || "—"}
                        </span>
                        {acc.accountCategory && (
                          <UIBadge variant="soft" color="neutral" size="xs">
                            {acc.accountCategory}
                          </UIBadge>
                        )}
                        {acc.isSystemAccount && (
                          <span
                            title="System seeded account"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-alt border border-border text-[9.5px] font-semibold text-text-muted"
                          >
                            <Lock className="size-2.5" />
                            System
                          </span>
                        )}
                      </div>
                    </div>
                  </UITableCell>

                  <UITableCell
                    className="py-2.5 px-3.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-col items-start gap-1">
                      <UIBadge
                        variant="soft"
                        color={accNatureMeta.badgeColor}
                        size="xs"
                      >
                        {accNatureMeta.shortLabel}
                      </UIBadge>
                      {accGroupName && accGroupId ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `${ROUTES.LEDGER}/${accNature}/groups/${accGroupId}`,
                            )
                          }
                          className="text-xs font-medium text-text hover:text-primary hover:underline transition-colors text-left truncate max-w-[165px]"
                          title={`Open ${accGroupName} group in pyramid`}
                        >
                          {accGroupName}
                        </button>
                      ) : (
                        <span className="text-xs text-text-muted">—</span>
                      )}
                    </div>
                  </UITableCell>

                  <UITableCell
                    align="right"
                    mono
                    className="py-2.5 px-3.5 text-xs text-text-muted"
                  >
                    {formatCurrency(acc.openingBalance ?? 0)}{" "}
                    <span className="text-[10px] font-bold">
                      {openingStanding}
                    </span>
                  </UITableCell>

                  <UITableCell
                    align="right"
                    mono
                    className="py-2.5 px-3.5 text-xs font-medium text-text-muted"
                  >
                    {formatCurrency(acc.debitTotal ?? 0)}
                  </UITableCell>

                  <UITableCell
                    align="right"
                    mono
                    className="py-2.5 px-3.5 text-xs font-medium text-text-muted"
                  >
                    {formatCurrency(acc.creditTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5">
                    <div className="inline-flex flex-col items-end">
                      <div className="inline-flex items-center gap-1.5 font-bold text-xs sm:text-sm text-text">
                        <span>{formatCurrency(acc.balance ?? 0)}</span>
                        <UIBadge
                          variant="soft"
                          color={standing === "DR" ? "info" : "purple"}
                          size="xs"
                        >
                          {standing}
                        </UIBadge>
                      </div>
                      {hasZeroActivity && (
                        <span className="text-[10px] text-text-muted">
                          Zero balance
                        </span>
                      )}
                    </div>
                  </UITableCell>

                  <UITableCell
                    align="right"
                    className="py-2.5 px-3.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<Eye />}
                        tooltip="Balance Sheet & Recalculate"
                        onClick={() => setBalanceDialogAccountId(acc._id)}
                      />
                      {canUpdateAccount && !acc.isSystemAccount && (
                        <UIIconButton
                          size="xs"
                          variant="ghost"
                          icon={<Pencil />}
                          tooltip="Edit Account"
                          onClick={() => handleOpenAccountDialog("edit", acc)}
                        />
                      )}
                      {canDeleteAccount && !acc.isSystemAccount && (
                        <UIIconButton
                          size="xs"
                          variant="ghost"
                          icon={<Trash2 />}
                          tooltip="Delete Account"
                          className="text-error hover:bg-error-soft"
                          onClick={() => handleRequestDelete(acc)}
                        />
                      )}
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<ChevronRight />}
                        tooltip="View Ledger Statement"
                        className="text-primary"
                        onClick={() => navigateToStatement(acc)}
                      />
                    </div>
                  </UITableCell>
                </UITableRow>
              );
            })
          )}
        </UITableBody>
      </PyramidTableShell>

      {/* Live Balance Sheet & Recalculation Dialog */}
      <AccountBalanceDetailsDialog
        isOpen={Boolean(balanceDialogAccountId)}
        onClose={() => setBalanceDialogAccountId(null)}
        accountId={balanceDialogAccountId}
        onRecalculateSuccess={() => fetchAllAccountsPage(1, false)}
        onEditAccount={
          canUpdateAccount ? (acc) => handleOpenAccountDialog("edit", acc) : undefined
        }
      />

      {/* General Account Create / Edit Dialog */}
      <AccountDialog
        isOpen={accountDialogState.isOpen}
        onClose={() =>
          setAccountDialogState((prev) => ({ ...prev, isOpen: false }))
        }
        mode={accountDialogState.mode}
        accountData={accountDialogState.accountData}
        accountGroups={accountGroups}
        canEdit={canUpdateAccount}
        onSwitchMode={(nextMode) =>
          setAccountDialogState((prev) => ({ ...prev, mode: nextMode }))
        }
        onSubmitCreate={createAccount}
        onSubmitUpdate={updateAccount}
        onSuccess={() => fetchAllAccountsPage(1, false)}
      />

      {/* Delete Confirmation */}
      <UIConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({
            isOpen: false,
            accountId: null,
            accountName: "",
            isDeleting: false,
          })
        }
        onConfirm={handleConfirmDelete}
        title="Delete Account?"
        description="Only accounts without existing ledger or voucher history can be deleted."
        itemName={deleteConfirm.accountName}
        intent="danger"
        confirmText="Delete Account"
        isLoading={deleteConfirm.isDeleting}
      />
    </div>
  );
};

export default AllLedgerAccountsDesktopPage;
