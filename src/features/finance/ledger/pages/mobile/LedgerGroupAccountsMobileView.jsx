import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  GitBranch,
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
  UIBadge,
  UISkeleton,
  UIConfirmDialog,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import {
  normalizeAccountNature,
  getAccountNatureMeta,
  formatStandingType,
  resolveEntityId,
} from "../../constants/accountNatureMeta";

const LedgerGroupAccountsMobileView = () => {
  const navigate = useNavigate();
  const { nature, groupId } = useParams();
  const normalizedNature = normalizeAccountNature(nature);
  const natureMeta = getAccountNatureMeta(normalizedNature || "ASSET");

  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();

  const {
    pyramidGroupAccounts = [],
    pyramidSelectedGroup,
    pyramidChildGroups = [],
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
  const [includeSubgroups, setIncludeSubgroups] = useState(true);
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
  const branchId = currentBranch?._id;
  const targetDeleteId = deleteConfirm.accountId;
  const targetDeleteName = deleteConfirm.accountName;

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
          limit: 10,
          append,
          search: searchQuery || undefined,
          includeSubgroups,
          companyId: queryCompanyId,
          branchId,
        });
      } catch (err) {
        if (!append) {
          uiToast.error("Failed to Load Accounts", typeof err === "string" ? err : undefined);
        }
      }
    },
    [groupId, getPyramidGroupAccounts, searchQuery, includeSubgroups, queryCompanyId, branchId],
  );

  useEffect(() => {
    fetchGroupAccountsPage(1, false);
  }, [fetchGroupAccountsPage]);

  const handleOpenAccountDialog = useCallback(
    (mode, accountData = null) => {
      if (normalizedNature && hasCompanyContext) {
        getAccountGroups({ all: true, nature: normalizedNature }).catch(() => {});
      }
      setAccountDialogState({ isOpen: true, mode, accountData });
    },
    [normalizedNature, hasCompanyContext, getAccountGroups],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!targetDeleteId) return;
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      await deleteAccount(targetDeleteId);
      uiToast.success("Account Deleted", `${targetDeleteName} has been removed.`);
      setDeleteConfirm({ isOpen: false, accountId: null, accountName: "", isDeleting: false });
      fetchGroupAccountsPage(1, false);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : undefined);
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  }, [targetDeleteId, targetDeleteName, deleteAccount, fetchGroupAccountsPage]);

  const isLoading = getPyramidGroupAccountsStatus === API_STATUS.LOADING;
  const standing = formatStandingType(pyramidAccountsSummary.netBalanceType);
  const backTarget = normalizedNature ? `${ROUTES.LEDGER}/${normalizedNature}` : ROUTES.LEDGER;

  return (
    <div className="p-3 pb-6 space-y-3 bg-bg min-h-full">
      {/* Group Header & Live Standing */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<ArrowLeft />}
              aria-label="Back to Groups"
              onClick={() => navigate(backTarget)}
            />
            <div className="min-w-0">
              <span className="text-sm font-bold text-text block truncate">
                {pyramidSelectedGroup?.groupName || "Group Accounts"}
              </span>
              <span className="text-[11px] text-text-muted block">
                {natureMeta.label} · {pyramidAccountsSummary.totalAccounts ?? 0} Accounts
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<RefreshCw />}
              isLoading={isLoading}
              aria-label="Refresh accounts"
              onClick={() => fetchGroupAccountsPage(1, false)}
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
          <span className="text-text-muted">Group Closing Balance</span>
          <div className="flex items-center gap-1 font-bold font-mono text-text">
            <span>{formatCurrency(pyramidAccountsSummary.netBalance ?? 0)}</span>
            <UIBadge variant="soft" color={standing === "DR" ? "info" : "purple"} size="xs">
              {standing}
            </UIBadge>
          </div>
        </div>
      </div>

      {/* Search + Optional Subgroups + Company Filter */}
      <div className="space-y-2">
        <UISearchInput
          size="sm"
          shortcut=""
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onSearch={(val) => setSearchQuery(val.trim())}
          placeholder="Search accounts by name or code..."
        />

        {(pyramidChildGroups.length > 0 || includeSubgroups) && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <UIButton
              size="xs"
              variant={includeSubgroups ? "soft" : "outline"}
              startIcon={<GitBranch className="size-3" />}
              onClick={() => setIncludeSubgroups((prev) => !prev)}
            >
              {includeSubgroups ? "Showing Subgroups" : `Include Subgroups (${pyramidChildGroups.length})`}
            </UIButton>
            {pyramidChildGroups.map((cg) => (
              <UIButton
                key={cg._id}
                size="xs"
                variant="outline"
                onClick={() =>
                  navigate(`${ROUTES.LEDGER}/${normalizedNature || nature}/groups/${resolveEntityId(cg)}`)
                }
              >
                {cg.groupName} →
              </UIButton>
            ))}
          </div>
        )}

        {companyFilter.canFilterCompanies && (
          <CompanyFilterSelect
            size="sm"
            value={companyFilter.selectedCompanyId}
            onChange={companyFilter.setSelectedCompanyId}
            className="w-full"
          />
        )}
      </div>

      {/* Account Balance Cards */}
      {isLoading && pyramidGroupAccounts.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <UISkeleton key={idx} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : pyramidGroupAccounts.length === 0 ? (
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
          {pyramidGroupAccounts.map((acc) => {
            const accStanding = formatStandingType(acc.balanceType);
            return (
              <div
                key={acc._id}
                onClick={() =>
                  navigate(
                    `${ROUTES.LEDGER}/${normalizedNature || nature}/groups/${groupId}/accounts/${acc._id}`,
                    { state: { account: acc, group: pyramidSelectedGroup } },
                  )
                }
                className="bg-surface border border-border rounded-xl p-3.5 shadow-2xs space-y-2.5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-text truncate">{acc.accountName}</span>
                      {acc.accountCategory && (
                        <UIBadge variant="soft" color="neutral" size="xs">
                          {acc.accountCategory}
                        </UIBadge>
                      )}
                      {acc.isSystemAccount && <Lock className="size-3 text-text-muted shrink-0" />}
                    </div>
                    <span className="text-[11px] font-mono text-text-muted">{acc.accountCode}</span>
                  </div>
                  <ChevronRight className="size-4 text-text-muted shrink-0 mt-0.5" />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-border/60">
                  <div>
                    <span className="text-[10px] text-text-muted block">Debit</span>
                    <span className="font-mono font-medium">{formatCurrency(acc.debitTotal ?? 0)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-muted block">Credit</span>
                    <span className="font-mono font-medium">{formatCurrency(acc.creditTotal ?? 0)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-text-muted block">Balance</span>
                    <span className="font-mono font-bold text-text">
                      {formatCurrency(acc.balance ?? 0)}{" "}
                      <span className="text-[10px]">{accStanding}</span>
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center justify-end gap-1 pt-1"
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

          {pyramidAccountsHasMore && (
            <UIButton
              fullWidth
              size="sm"
              variant="outline"
              isLoading={pyramidAccountsIsLoadingMore}
              onClick={() => fetchGroupAccountsPage((pyramidAccountsPage || 1) + 1, true)}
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
        onRecalculateSuccess={() => fetchGroupAccountsPage(1, false)}
        onEditAccount={
          canUpdateAccount ? (acc) => handleOpenAccountDialog("edit", acc) : undefined
        }
      />

      <AccountDialog
        isOpen={accountDialogState.isOpen}
        onClose={() => setAccountDialogState((prev) => ({ ...prev, isOpen: false }))}
        mode={accountDialogState.mode}
        accountData={accountDialogState.accountData}
        accountGroups={
          accountGroups.length > 0
            ? accountGroups
            : [pyramidSelectedGroup, ...(pyramidChildGroups || [])].filter(Boolean)
        }
        defaultGroupId={groupId}
        canEdit={canUpdateAccount}
        onSwitchMode={(nextMode) =>
          setAccountDialogState((prev) => ({ ...prev, mode: nextMode }))
        }
        onSubmitCreate={createAccount}
        onSubmitUpdate={updateAccount}
        onSuccess={() => fetchGroupAccountsPage(1, false)}
      />

      <UIConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({ isOpen: false, accountId: null, accountName: "", isDeleting: false })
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

export default LedgerGroupAccountsMobileView;
