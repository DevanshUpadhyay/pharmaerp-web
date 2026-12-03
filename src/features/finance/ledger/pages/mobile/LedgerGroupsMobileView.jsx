import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  CornerDownRight,
  Eye,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import { useWorkMode, WORK_MODES } from "@/contexts/WorkModeContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccountGroup from "@/features/finance/chart-of-accounts/account-groups/hooks/useAccountGroup";
import { AccountGroupDialog } from "@/features/finance/chart-of-accounts/account-groups/components/AccountGroupDialog";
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

const LedgerGroupsMobileView = () => {
  const navigate = useNavigate();
  const { nature } = useParams();
  const normalizedNature = useMemo(() => normalizeAccountNature(nature), [nature]);
  const natureMeta = getAccountNatureMeta(normalizedNature || "ASSET");

  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();
  const { workMode } = useWorkMode();

  const {
    pyramidGroups = [],
    pyramidGroupsPage = 1,
    pyramidGroupsHasMore = false,
    pyramidGroupsIsLoadingMore = false,
    pyramidGroupsSummary = {},
    getPyramidGroupsStatus,
    getPyramidGroups,
  } = useLedger();

  const {
    accountGroups = [],
    getAccountGroups,
    createAccountGroup,
    updateAccountGroup,
    deleteAccountGroup,
  } = useAccountGroup();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    mode: "create",
    groupData: null,
  });
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    groupId: null,
    groupName: "",
    isDeleting: false,
  });

  const queryCompanyId = companyFilter.queryCompanyId;
  const isWorkspaceLevel = companyFilter.isWorkspaceLevel;
  const branchId = currentBranch?._id;
  const targetDeleteId = deleteConfirm.groupId;
  const targetDeleteName = deleteConfirm.groupName;

  const isCompanyOperating =
    !isWorkspaceLevel && workMode === WORK_MODES.OPERATION;
  const canCreateGroup = isCompanyOperating && can("account-group:create");
  const canUpdateGroup = isCompanyOperating && can("account-group:update");
  const canDeleteGroup = isCompanyOperating && can("account-group:delete");

  const fetchGroupsPage = useCallback(
    async (pageNum = 1, append = false) => {
      const resolvedNature = normalizeAccountNature(nature);
      if (!resolvedNature) return;
      try {
        await getPyramidGroups({
          nature: resolvedNature,
          search: searchQuery || undefined,
          companyId: queryCompanyId,
          branchId,
          all: false,
          page: pageNum,
          limit: 10,
          append,
        });
      } catch (err) {
        if (!append) {
          uiToast.error("Failed to Load Account Groups", typeof err === "string" ? err : undefined);
        }
      }
    },
    [nature, getPyramidGroups, searchQuery, queryCompanyId, branchId],
  );

  useEffect(() => {
    fetchGroupsPage(1, false);
  }, [fetchGroupsPage]);

  const handleOpenDialog = (mode, groupData = null) => {
    if (normalizedNature && !isWorkspaceLevel) {
      getAccountGroups({ all: true, nature: normalizedNature }).catch(() => {});
    }
    setDialogState({ isOpen: true, mode, groupData });
  };

  const handleConfirmDelete = async () => {
    if (!targetDeleteId) return;
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      await deleteAccountGroup(targetDeleteId);
      uiToast.success("Group Deleted", `${targetDeleteName} has been removed.`);
      setDeleteConfirm({ isOpen: false, groupId: null, groupName: "", isDeleting: false });
      fetchGroupsPage(1, false);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : undefined);
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  };

  const isLoading = getPyramidGroupsStatus === API_STATUS.LOADING;
  const standing = formatStandingType(pyramidGroupsSummary.netBalanceType);

  if (!normalizedNature) {
    return (
      <div className="p-4 text-center space-y-3">
        <p className="text-sm font-bold text-text">Invalid Account Type</p>
        <UIButton size="sm" variant="primary" onClick={() => navigate(ROUTES.LEDGER)}>
          Back to Types
        </UIButton>
      </div>
    );
  }

  return (
    <div className="p-3 pb-6 space-y-3 bg-bg min-h-full">
      {/* Sticky Header Bar */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<ArrowLeft />}
              aria-label="Back to Account Types"
              onClick={() => navigate(ROUTES.LEDGER)}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-text truncate">{natureMeta.label}</span>
                <UIBadge variant="soft" color={natureMeta.badgeColor} size="xs">
                  {normalizedNature}
                </UIBadge>
              </div>
              <p className="text-[11px] text-text-muted">
                {pyramidGroupsSummary.totalGroups ?? 0} Groups ·{" "}
                {pyramidGroupsSummary.totalAccounts ?? 0} Accounts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <UIIconButton
              size="sm"
              variant="outline"
              icon={<RefreshCw />}
              isLoading={isLoading}
              aria-label="Refresh groups"
              onClick={() => fetchGroupsPage(1, false)}
            />
            {canCreateGroup && (
              <UIButton
                size="sm"
                variant="primary"
                startIcon={<Plus className="size-3.5" />}
                onClick={() => handleOpenDialog("create", null)}
              >
                Group
              </UIButton>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs">
          <span className="text-text-muted">Net Nature Standing</span>
          <div className="flex items-center gap-1 font-bold font-mono text-text">
            <span>{formatCurrency(pyramidGroupsSummary.netBalance ?? 0)}</span>
            <UIBadge variant="soft" color={standing === "DR" ? "info" : "purple"} size="xs">
              {standing}
            </UIBadge>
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
          placeholder={`Search ${natureMeta.shortLabel.toLowerCase()} groups...`}
        />
        {companyFilter.isWorkspaceLevel && (
          <CompanyFilterSelect
            size="sm"
            value={companyFilter.selectedCompanyId}
            onChange={companyFilter.setSelectedCompanyId}
            className="w-full"
          />
        )}
      </div>

      {/* Group Cards */}
      {isLoading && pyramidGroups.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <UISkeleton key={idx} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : pyramidGroups.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-text">No groups found</p>
          {canCreateGroup && (
            <UIButton
              size="sm"
              variant="primary"
              startIcon={<Plus className="size-3.5" />}
              onClick={() => handleOpenDialog("create", null)}
            >
              Add {natureMeta.shortLabel} Group
            </UIButton>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {pyramidGroups.map((grp) => {
            const grpStanding = formatStandingType(grp.netBalanceType);
            const indentMargin = Math.min(grp.depth || 0, 3) * 14;

            return (
              <div
                key={grp._id}
                style={{ marginLeft: `${indentMargin}px` }}
                onClick={() =>
                  navigate(`${ROUTES.LEDGER}/${normalizedNature}/groups/${resolveEntityId(grp)}`, {
                    state: { group: grp },
                  })
                }
                className="bg-surface border border-border rounded-xl p-3 shadow-2xs space-y-2 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5 min-w-0">
                    {(grp.depth || 0) > 0 && (
                      <CornerDownRight className="size-3.5 text-text-muted shrink-0 mt-1" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-text truncate">{grp.groupName}</span>
                        {grp.isSystemGroup && (
                          <Lock className="size-3 text-text-muted shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-text-muted">{grp.groupCode}</span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-text-muted shrink-0 mt-0.5" />
                </div>

                <div
                  className="pt-2 border-t border-border/60 flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-text">
                      {formatCurrency(grp.netBalance ?? 0)}{" "}
                      <span className="text-[10px] text-text-muted">{grpStanding}</span>
                    </span>
                    <span className="text-[11px] text-text-muted">
                      · {grp.totalAccountCount ?? 0} acc
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <UIIconButton
                      size="xs"
                      variant="ghost"
                      icon={<Eye />}
                      aria-label="Inspect group"
                      onClick={() => handleOpenDialog("view", grp)}
                    />
                    {canUpdateGroup && !grp.isSystemGroup && (
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<Pencil />}
                        aria-label="Edit group"
                        onClick={() => handleOpenDialog("edit", grp)}
                      />
                    )}
                    {canDeleteGroup && !grp.isSystemGroup && (
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<Trash2 />}
                        aria-label="Delete group"
                        className="text-error"
                        onClick={() =>
                          setDeleteConfirm({
                            isOpen: true,
                            groupId: grp._id,
                            groupName: grp.groupName,
                            isDeleting: false,
                          })
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {pyramidGroupsHasMore && (
            <UIButton
              fullWidth
              size="sm"
              variant="outline"
              isLoading={pyramidGroupsIsLoadingMore}
              onClick={() => fetchGroupsPage((pyramidGroupsPage || 1) + 1, true)}
            >
              Load More Groups
            </UIButton>
          )}
        </div>
      )}

      <AccountGroupDialog
        isOpen={dialogState.isOpen}
        onClose={() => setDialogState((prev) => ({ ...prev, isOpen: false }))}
        mode={dialogState.mode}
        groupData={dialogState.groupData}
        accountGroups={accountGroups.length > 0 ? accountGroups : pyramidGroups}
        defaultNature={normalizedNature}
        lockNature
        onSubmitCreate={createAccountGroup}
        onSubmitUpdate={updateAccountGroup}
        onSuccess={() => fetchGroupsPage(1, false)}
      />

      <UIConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({ isOpen: false, groupId: null, groupName: "", isDeleting: false })
        }
        onConfirm={handleConfirmDelete}
        title="Delete Account Group?"
        itemName={deleteConfirm.groupName}
        intent="danger"
        confirmText="Delete Group"
        isLoading={deleteConfirm.isDeleting}
      />
    </div>
  );
};

export default LedgerGroupsMobileView;
