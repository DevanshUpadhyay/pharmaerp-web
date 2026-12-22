import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye,
  Layers,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccount from "@/features/finance/chart-of-accounts/accounts/hooks/useAccount";
import useAccountGroup from "@/features/finance/chart-of-accounts/account-groups/hooks/useAccountGroup";
import { AccountDialog } from "@/features/finance/chart-of-accounts/accounts/components/AccountDialog";
import AccountBalanceDetailsDialog from "@/features/finance/account-balances/components/AccountBalanceDetailsDialog";
import { CompanyFilterSelect } from "@/components/shared";
import {
  UIButton,
  UIIconButton,
  UISearchInput,
  UISelect,
  UIBadge,
  UISkeleton,
  UIConfirmDialog,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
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

const AllLedgerAccountsMobileView = () => {
  const navigate = useNavigate();
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();

  const {
    allLedgerAccounts = [],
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

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryCompanyId = companyFilter.queryCompanyId;
  const hasCompanyContext = companyFilter.hasCompanyContext;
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
          limit: 10,
          append,
          search: searchQuery || undefined,
          nature: natureFilter !== "ALL" ? natureFilter : undefined,
          companyId: queryCompanyId,
          branchId,
        });
      } catch (err) {
        if (!append) {
          uiToast.error(
            "Failed to Load Accounts",
            typeof err === "string" ? err : undefined,
          );
        }
      }
    },
    [getAllLedgerAccounts, searchQuery, natureFilter, queryCompanyId, branchId],
  );

  useEffect(() => {
    fetchAllAccountsPage(1, false);
  }, [fetchAllAccountsPage]);

  const handleOpenAccountDialog = useCallback(
    (mode, accountData = null) => {
      if (hasCompanyContext) {
        getAccountGroups({ all: true }).catch(() => {});
      }
      setAccountDialogState({ isOpen: true, mode, accountData });
    },
    [hasCompanyContext, getAccountGroups],
  );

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
        typeof err === "string" ? err : undefined,
      );
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  }, [targetDeleteId, targetDeleteName, deleteAccount, fetchAllAccountsPage]);

  const isLoading = getAllAccountsStatus === API_STATUS.LOADING;
  const standing = formatStandingType(allAccountsSummary.netBalanceType);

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
    <div className="p-3 pb-6 space-y-3 bg-bg min-h-full">
      {/* Directory Header & Net Standing */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-sm font-bold text-text block truncate">
              All Ledger Accounts
            </span>
            <span className="text-[11px] text-text-muted block">
              {allAccountsSummary.totalAccounts ?? 0} Accounts · Search across all
              natures &amp; groups
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<Layers />}
              aria-label="Hierarchy view"
              onClick={() => navigate(ROUTES.LEDGER)}
            />
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<RefreshCw />}
              isLoading={isLoading}
              aria-label="Refresh accounts"
              onClick={() => fetchAllAccountsPage(1, false)}
            />
            {canCreateAccount && (
              <UIButton
                size="sm"
                variant="primary"
                startIcon={<Plus className="size-3.5" />}
                onClick={() => handleOpenAccountDialog("create", null)}
              >
                Account
              </UIButton>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs">
          <span className="text-text-muted">Combined Net Balance</span>
          <div className="flex items-center gap-1 font-bold font-mono text-text">
            <span>{formatCurrency(allAccountsSummary.netBalance ?? 0)}</span>
            <UIBadge
              variant="soft"
              color={standing === "DR" ? "info" : "purple"}
              size="xs"
            >
              {standing}
            </UIBadge>
          </div>
        </div>
      </div>

      {/* Search + Nature Filter + Company Filter */}
      <div className="space-y-2">
        <UISearchInput
          size="sm"
          shortcut=""
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onSearch={(val) => setSearchQuery(val.trim())}
          placeholder="Search any ledger (e.g. Axis Bank, Cash, GST)..."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <UISelect
            size="sm"
            value={natureFilter}
            onChange={(val) => setNatureFilter(val || "ALL")}
            options={NATURE_FILTER_OPTIONS}
            placeholder="All Natures"
          />

          {companyFilter.canFilterCompanies && (
            <CompanyFilterSelect
              size="sm"
              value={companyFilter.selectedCompanyId}
              onChange={companyFilter.setSelectedCompanyId}
              className="w-full"
            />
          )}
        </div>
      </div>

      {/* Account Balance Cards */}
      {isLoading && allLedgerAccounts.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <UISkeleton key={idx} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : allLedgerAccounts.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-text">No accounts found</p>
          {canCreateAccount && (
            <UIButton
              size="sm"
              variant="primary"
              startIcon={<Plus className="size-3.5" />}
              onClick={() => handleOpenAccountDialog("create", null)}
            >
              Add Account
            </UIButton>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {allLedgerAccounts.map((acc) => {
            const accStanding = formatStandingType(acc.balanceType);
            const accNature =
              normalizeAccountNature(
                acc.accountNature || acc.accountGroupId?.nature,
              ) || "ASSET";
            const accNatureMeta = getAccountNatureMeta(accNature);
            const accGroupName =
              typeof acc.accountGroupId === "object"
                ? acc.accountGroupId?.groupName
                : null;

            return (
              <div
                key={acc._id}
                onClick={() => navigateToStatement(acc)}
                className="bg-surface border border-border rounded-xl p-3.5 shadow-2xs space-y-2.5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-text truncate">
                        {acc.accountName}
                      </span>
                      {acc.isSystemAccount && (
                        <Lock className="size-3 text-text-muted shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                      <UIBadge
                        variant="soft"
                        color={accNatureMeta.badgeColor}
                        size="xs"
                      >
                        {accNatureMeta.shortLabel}
                      </UIBadge>
                      {accGroupName && (
                        <span className="text-[11px] font-medium text-text-muted truncate">
                          {accGroupName}
                        </span>
                      )}
                      {acc.accountCode && (
                        <span className="text-[10.5px] font-mono text-text-muted">
                          · {acc.accountCode}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-center justify-end gap-1 font-bold font-mono text-sm text-text">
                      <span>{formatCurrency(acc.balance ?? 0)}</span>
                      <UIBadge
                        variant="soft"
                        color={accStanding === "DR" ? "info" : "purple"}
                        size="xs"
                      >
                        {accStanding}
                      </UIBadge>
                    </div>
                    <span className="text-[10px] text-text-muted">
                      Dr {formatCurrency(acc.debitTotal ?? 0)} · Cr{" "}
                      {formatCurrency(acc.creditTotal ?? 0)}
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center justify-end gap-1 pt-1 border-t border-border/50"
                  onClick={(e) => e.stopPropagation()}
                >
                  <UIIconButton
                    size="xs"
                    variant="ghost"
                    icon={<Eye />}
                    aria-label="View balance breakdown"
                    onClick={() => setBalanceDialogAccountId(acc._id)}
                  />
                  {canUpdateAccount && !acc.isSystemAccount && (
                    <UIIconButton
                      size="xs"
                      variant="ghost"
                      icon={<Pencil />}
                      aria-label="Edit account"
                      onClick={() => handleOpenAccountDialog("edit", acc)}
                    />
                  )}
                  {canDeleteAccount && !acc.isSystemAccount && (
                    <UIIconButton
                      size="xs"
                      variant="ghost"
                      icon={<Trash2 />}
                      aria-label="Delete account"
                      className="text-error"
                      onClick={() =>
                        setDeleteConfirm({
                          isOpen: true,
                          accountId: acc._id,
                          accountName: acc.accountName,
                          isDeleting: false,
                        })
                      }
                    />
                  )}
                </div>
              </div>
            );
          })}

          {allAccountsHasMore && (
            <UIButton
              fullWidth
              size="sm"
              variant="outline"
              isLoading={allAccountsIsLoadingMore}
              onClick={() =>
                fetchAllAccountsPage((allAccountsPage || 1) + 1, true)
              }
            >
              Load More Accounts
            </UIButton>
          )}
        </div>
      )}

      <AccountBalanceDetailsDialog
        isOpen={Boolean(balanceDialogAccountId)}
        onClose={() => setBalanceDialogAccountId(null)}
        accountId={balanceDialogAccountId}
        onRecalculateSuccess={() => fetchAllAccountsPage(1, false)}
        onEditAccount={
          canUpdateAccount ? (acc) => handleOpenAccountDialog("edit", acc) : undefined
        }
      />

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
        itemName={deleteConfirm.accountName}
        intent="danger"
        confirmText="Delete Account"
        isLoading={deleteConfirm.isDeleting}
      />
    </div>
  );
};

export default AllLedgerAccountsMobileView;
