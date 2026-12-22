import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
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
  GitBranch,
  Lock,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency, formatDate } from "@/utils";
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
  normalizeAccountNature,
  getAccountNatureMeta,
  formatStandingType,
  resolveEntityId,
} from "../../constants/accountNatureMeta";

const BALANCE_TYPE_OPTIONS = [
  { label: "All Balances", value: "all" },
  { label: "Debit (Dr)", value: "dr" },
  { label: "Credit (Cr)", value: "cr" },
];

const PAGE_LIMIT = 10;

const LedgerGroupAccountsDesktopPage = () => {
  const navigate = useNavigate();
  const { nature, groupId } = useParams();
  const normalizedNature = normalizeAccountNature(nature);
  const natureMeta = getAccountNatureMeta(normalizedNature || "ASSET");

  const scrollContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();

  const {
    pyramidGroupAccounts = [],
    pyramidSelectedGroup,
    pyramidChildGroups = [],
    pyramidAccountsTotal = 0,
    pyramidAccountsPage = 1,
    pyramidAccountsHasMore = false,
    pyramidAccountsIsLoadingMore = false,
    pyramidAccountsSummary = {},
    getPyramidGroupAccountsStatus,
    getPyramidGroupAccounts,
  } = useLedger();

  const { createAccount, updateAccount, deleteAccount } = useAccount();
  const { accountGroups = [], getAccountGroups } = useAccountGroup();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [balanceTypeFilter, setBalanceTypeFilter] = useState("all");
  const [includeSubgroups, setIncludeSubgroups] = useState(true);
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

  const canCreateAccount = hasCompanyContext && can("account:create");
  const canUpdateAccount = hasCompanyContext && can("account:update");
  const canDeleteAccount = hasCompanyContext && can("account:delete");

  const fetchGroupAccountsPage = useCallback(
    async (pageNum = 1, append = false) => {
      if (!groupId) return;
      try {
        await getPyramidGroupAccounts({
          accountGroupId: groupId,
          page: pageNum,
          limit: PAGE_LIMIT,
          append,
          search: searchQuery || undefined,
          balanceType: balanceTypeFilter !== "all" ? balanceTypeFilter : undefined,
          includeSubgroups,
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
          uiToast.error("Failed to Load Group Accounts", typeof err === "string" ? err : undefined);
        }
      }
    },
    [
      groupId,
      getPyramidGroupAccounts,
      searchQuery,
      balanceTypeFilter,
      includeSubgroups,
      sortBy,
      sortOrder,
      queryCompanyId,
      branchId,
    ],
  );

  useEffect(() => {
    fetchGroupAccountsPage(1, false);
  }, [fetchGroupAccountsPage]);

  const handleLoadMore = useCallback(() => {
    if (!pyramidAccountsHasMore || pyramidAccountsIsLoadingMore) return;
    fetchGroupAccountsPage((pyramidAccountsPage || 1) + 1, true);
  }, [pyramidAccountsHasMore, pyramidAccountsIsLoadingMore, pyramidAccountsPage, fetchGroupAccountsPage]);

  const ensureDialogGroupsLoaded = useCallback(() => {
    if (!normalizedNature || !hasCompanyContext) return;
    getAccountGroups({ all: true, nature: normalizedNature }).catch(() => {});
  }, [normalizedNature, hasCompanyContext, getAccountGroups]);

  const isLoading = getPyramidGroupAccountsStatus === API_STATUS.LOADING;
  const isInitialError =
    getPyramidGroupAccountsStatus === API_STATUS.ERROR && pyramidGroupAccounts.length === 0;

  const statCards = useMemo(() => {
    const netStanding = formatStandingType(pyramidAccountsSummary.netBalanceType);
    const drCount = pyramidAccountsSummary.drCount ?? 0;
    const crCount = pyramidAccountsSummary.crCount ?? 0;

    return [
      {
        key: "accounts",
        title: pyramidSelectedGroup?.groupName || "Group Accounts",
        value: pyramidAccountsSummary.totalAccounts ?? 0,
        subtitle: `${pyramidAccountsSummary.activeAccounts ?? 0} active · zero-balance included`,
        icon: BookOpen,
        color: natureMeta.statColor,
      },
      {
        key: "debit",
        title: "Total Debit (Dr)",
        value: formatCurrency(pyramidAccountsSummary.totalDebit ?? 0),
        subtitle: `${drCount} debit-standing accounts`,
        icon: Wallet,
        color: "info",
      },
      {
        key: "credit",
        title: "Total Credit (Cr)",
        value: formatCurrency(pyramidAccountsSummary.totalCredit ?? 0),
        subtitle: `${crCount} credit-standing accounts`,
        icon: Landmark,
        color: "warning",
      },
      {
        key: "net",
        title: `Net Standing (${netStanding})`,
        value: formatCurrency(pyramidAccountsSummary.netBalance ?? 0),
        subtitle: includeSubgroups ? "Includes subgroup accounts" : "Direct group accounts",
        icon: Scale,
        color: netStanding === "DR" ? "success" : "purple",
      },
    ];
  }, [pyramidAccountsSummary, pyramidSelectedGroup?.groupName, natureMeta.statColor, includeSubgroups]);

  const subgroupJumpOptions = useMemo(() => {
    if (!pyramidChildGroups || pyramidChildGroups.length === 0) return [];
    return [
      { label: `Subgroups (${pyramidChildGroups.length})`, value: "" },
      ...pyramidChildGroups.map((cg) => ({
        label: cg.groupName,
        value: resolveEntityId(cg),
      })),
    ];
  }, [pyramidChildGroups]);

  const handleSort = useCallback(
    (field) => {
      if (sortBy === field) {
        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(field);
        setSortOrder(field === "accountName" || field === "accountCode" ? "asc" : "desc");
      }
    },
    [sortBy],
  );

  const handleOpenAccountDialog = useCallback(
    (mode, accountData = null) => {
      ensureDialogGroupsLoaded();
      setAccountDialogState({ isOpen: true, mode, accountData });
    },
    [ensureDialogGroupsLoaded],
  );

  const handleRequestDelete = useCallback((acc) => {
    setDeleteConfirm({
      isOpen: true,
      accountId: acc._id,
      accountName: acc.accountName,
      isDeleting: false,
    });
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteConfirm.accountId) return;
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      await deleteAccount(deleteConfirm.accountId);
      uiToast.success("Account Deleted", `${deleteConfirm.accountName} has been removed.`);
      setDeleteConfirm({ isOpen: false, accountId: null, accountName: "", isDeleting: false });
      fetchGroupAccountsPage(1, false);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : "Could not delete account.");
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  }, [deleteConfirm.accountId, deleteConfirm.accountName, deleteAccount, fetchGroupAccountsPage]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setSearchQuery("");
    setBalanceTypeFilter("all");
    setIncludeSubgroups(false);
  }, []);

  const backTarget = normalizedNature ? `${ROUTES.LEDGER}/${normalizedNature}` : ROUTES.LEDGER;
  const hasFilters = Boolean(searchInput || searchQuery || balanceTypeFilter !== "all" || includeSubgroups);

  const dialogGroupOptions = useMemo(() => {
    if (accountGroups.length > 0) return accountGroups;
    const fallback = [];
    if (pyramidSelectedGroup) fallback.push(pyramidSelectedGroup);
    if (pyramidChildGroups?.length) fallback.push(...pyramidChildGroups);
    return fallback;
  }, [accountGroups, pyramidSelectedGroup, pyramidChildGroups]);

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <PyramidStatCards
        cards={statCards}
        isLoading={isLoading && pyramidGroupAccounts.length === 0}
      />

      {/* ── 2. Streamlined Single-Row Filter Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <UIButton
          type="button"
          variant="outline"
          size="md"
          onClick={() => navigate(backTarget)}
          className="h-10 px-2.5 text-text-muted hover:text-text shrink-0"
          title={`Back to ${natureMeta.label} Groups`}
        >
          <ArrowLeft className="size-4" />
        </UIButton>

        <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search accounts by name or code..."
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

        {subgroupJumpOptions.length > 0 && (
          <div className="w-[175px] sm:w-[190px]">
            <UISelect
              value=""
              placeholder={`Subgroups (${pyramidChildGroups.length})`}
              options={subgroupJumpOptions}
              onChange={(targetId) => {
                if (targetId && normalizedNature) {
                  navigate(`${ROUTES.LEDGER}/${normalizedNature}/groups/${targetId}`);
                }
              }}
              size="md"
            />
          </div>
        )}

        {(pyramidChildGroups.length > 0 || includeSubgroups) && (
          <UIButton
            type="button"
            variant={includeSubgroups ? "primary" : "outline"}
            size="md"
            startIcon={<GitBranch className="size-4" />}
            onClick={() => setIncludeSubgroups((prev) => !prev)}
            className="h-10 px-3 text-xs shrink-0"
          >
            {includeSubgroups ? "Including Subgroups" : "Include Subgroups"}
          </UIButton>
        )}

        <div className="w-[140px] sm:w-[155px]">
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
            onClick={() => fetchGroupAccountsPage(1, false)}
            className="h-10 w-10 p-0 text-text-muted hover:text-text cursor-pointer"
            title="Refresh group accounts"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          {canCreateAccount && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-4" />}
              onClick={() => handleOpenAccountDialog("create", null)}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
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
        hasMore={pyramidAccountsHasMore}
        isLoading={isLoading && pyramidGroupAccounts.length === 0}
        isLoadingMore={pyramidAccountsIsLoadingMore}
        total={pyramidAccountsTotal}
        loadedCount={pyramidGroupAccounts.length}
        entityLabel="accounts"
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
              sortDirection={sortBy === "accountCode" ? sortOrder : null}
              onSort={() => handleSort("accountCode")}
              className="min-w-[115px]"
            >
              Code
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[125px]">
              Opening (₹)
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "debitTotal" ? sortOrder : null}
              onSort={() => handleSort("debitTotal")}
              className="min-w-[125px]"
            >
              Total Debit
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "creditTotal" ? sortOrder : null}
              onSort={() => handleSort("creditTotal")}
              className="min-w-[125px]"
            >
              Total Credit
            </UITableHead>
            <UITableHead
              sticky
              align="right"
              sortable
              sortDirection={sortBy === "balance" ? sortOrder : null}
              onSort={() => handleSort("balance")}
              className="min-w-[155px]"
            >
              Closing Balance
            </UITableHead>
            <UITableHead
              sticky
              sortable
              sortDirection={sortBy === "lastTransactionAt" ? sortOrder : null}
              onSort={() => handleSort("lastTransactionAt")}
              className="min-w-[130px]"
            >
              Status / Activity
            </UITableHead>
            <UITableHead sticky align="right" className="w-[130px]">
              Actions
            </UITableHead>
          </UITableRow>
        </UITableHeader>

        <UITableBody>
          {isLoading && pyramidGroupAccounts.length === 0 ? (
            <UITableLoading colSpan={8} rows={8} />
          ) : isInitialError ? (
            <UITableEmpty
              colSpan={8}
              title="Account group could not be loaded"
              description="This group may have been deleted or belongs to a different company scope."
              action={
                <UIButton
                  size="sm"
                  variant="primary"
                  startIcon={<ArrowLeft className="size-4" />}
                  onClick={() => navigate(backTarget)}
                >
                  Back to {natureMeta.label} Groups
                </UIButton>
              }
            />
          ) : pyramidGroupAccounts.length === 0 ? (
            <UITableEmpty
              colSpan={8}
              title="No ledger accounts found in this group"
              description={
                hasFilters
                  ? "Adjust your search or balance filter criteria."
                  : pyramidChildGroups.length > 0 && !includeSubgroups
                    ? `This group has ${pyramidChildGroups.length} subgroup(s). Toggle "Include Subgroups" or pick a subgroup above.`
                    : "Create an account under this group to start tracking its balance and ledger."
              }
              action={
                hasFilters ? (
                  <UIButton size="sm" variant="outline" onClick={handleResetFilters}>
                    Reset Filters
                  </UIButton>
                ) : pyramidChildGroups.length > 0 && !includeSubgroups ? (
                  <UIButton
                    size="sm"
                    variant="secondary"
                    startIcon={<GitBranch className="size-4" />}
                    onClick={() => setIncludeSubgroups(true)}
                  >
                    Include Subgroup Accounts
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
            pyramidGroupAccounts.map((acc) => {
              const standing = formatStandingType(acc.balanceType);
              const openingStanding = formatStandingType(acc.openingBalanceType);
              const accGroupName =
                typeof acc.accountGroupId === "object" ? acc.accountGroupId?.groupName : null;
              const accGroupId = resolveEntityId(acc.accountGroupId);
              const isFromSubgroup = includeSubgroups && accGroupId && accGroupId !== String(groupId);
              const hasZeroActivity =
                Number(acc.debitTotal || 0) === 0 &&
                Number(acc.creditTotal || 0) === 0 &&
                Number(acc.balance || 0) === 0;

              return (
                <UITableRow
                  key={acc._id}
                  onClick={() =>
                    navigate(
                      `${ROUTES.LEDGER}/${normalizedNature || nature}/groups/${groupId}/accounts/${acc._id}`,
                      {
                        state: {
                          account: acc,
                          group: pyramidSelectedGroup,
                        },
                      },
                    )
                  }
                  className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                >
                  <UITableCell className="py-2.5 px-3.5">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="font-semibold text-xs sm:text-sm text-text group-hover:text-primary transition-colors truncate">
                        {acc.accountName}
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
                      {isFromSubgroup && accGroupName && (
                        <UIBadge variant="outline" color="info" size="xs">
                          {accGroupName}
                        </UIBadge>
                      )}
                      {showCompanyBadges && (
                        <CompanyBadge company={acc.companyId} />
                      )}
                    </div>
                  </UITableCell>

                  <UITableCell mono className="py-2.5 px-3.5 text-xs font-semibold text-text-muted">
                    {acc.accountCode || "—"}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs text-text-muted">
                    {formatCurrency(acc.openingBalance ?? 0)}{" "}
                    <span className="text-[10px] font-bold">{openingStanding}</span>
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
                    {formatCurrency(acc.debitTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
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
                        <span className="text-[10px] text-text-muted">Zero balance</span>
                      )}
                    </div>
                  </UITableCell>

                  <UITableCell className="py-2.5 px-3.5">
                    <div className="flex flex-col">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-xs font-semibold",
                          acc.status === "inactive"
                            ? "text-error"
                            : "text-success",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            acc.status === "inactive" ? "bg-error" : "bg-success",
                          )}
                        />
                        {acc.status === "inactive" ? "Inactive" : "Active"}
                      </span>
                      <span className="text-[10.5px] text-text-muted">
                        {acc.lastTransactionAt
                          ? formatDate(acc.lastTransactionAt)
                          : "No activity yet"}
                      </span>
                    </div>
                  </UITableCell>

                  <UITableCell align="right" className="py-2.5 px-3.5" onClick={(e) => e.stopPropagation()}>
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
                        onClick={() =>
                          navigate(
                            `${ROUTES.LEDGER}/${normalizedNature || nature}/groups/${groupId}/accounts/${acc._id}`,
                            {
                              state: {
                                account: acc,
                                group: pyramidSelectedGroup,
                              },
                            },
                          )
                        }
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
        onRecalculateSuccess={() => fetchGroupAccountsPage(1, false)}
        onEditAccount={
          canUpdateAccount ? (acc) => handleOpenAccountDialog("edit", acc) : undefined
        }
      />

      {/* Pre-Contextualized Account Create / Edit Dialog */}
      <AccountDialog
        isOpen={accountDialogState.isOpen}
        onClose={() => setAccountDialogState((prev) => ({ ...prev, isOpen: false }))}
        mode={accountDialogState.mode}
        accountData={accountDialogState.accountData}
        accountGroups={dialogGroupOptions}
        defaultGroupId={groupId}
        canEdit={canUpdateAccount}
        onSwitchMode={(nextMode) =>
          setAccountDialogState((prev) => ({ ...prev, mode: nextMode }))
        }
        onSubmitCreate={createAccount}
        onSubmitUpdate={updateAccount}
        onSuccess={() => fetchGroupAccountsPage(1, false)}
      />

      {/* Delete Confirmation */}
      <UIConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({ isOpen: false, accountId: null, accountName: "", isDeleting: false })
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

export default LedgerGroupAccountsDesktopPage;
