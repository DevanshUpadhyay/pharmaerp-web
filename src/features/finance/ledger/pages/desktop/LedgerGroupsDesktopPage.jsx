import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  FolderTree,
  BookOpen,
  Scale,
  Wallet,
  Search,
  Plus,
  RefreshCw,
  RotateCcw,
  Eye,
  Pencil,
  Trash2,
  ChevronRight,
  CornerDownRight,
  Lock,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter, usePermission } from "@/hooks";
import { useWorkMode, WORK_MODES } from "@/contexts/WorkModeContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useAccountGroup from "@/features/finance/chart-of-accounts/account-groups/hooks/useAccountGroup";
import { AccountGroupDialog } from "@/features/finance/chart-of-accounts/account-groups/components/AccountGroupDialog";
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

const STATUS_FILTER_OPTIONS = [
  { label: "All Status", value: "all" },
  { label: "Active Only", value: "active" },
  { label: "Inactive Only", value: "inactive" },
];

const PAGE_LIMIT = 10;

const LedgerGroupsDesktopPage = () => {
  const navigate = useNavigate();
  const { nature } = useParams();
  const normalizedNature = normalizeAccountNature(nature);
  const natureMeta = getAccountNatureMeta(normalizedNature || "ASSET");

  const scrollContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();
  const { can } = usePermission();
  const { workMode } = useWorkMode();

  const {
    pyramidGroups = [],
    pyramidGroupsTotal = 0,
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
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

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

  const isCompanyOperating =
    !isWorkspaceLevel && workMode === WORK_MODES.OPERATION;
  const canCreateGroup = isCompanyOperating && can("account-group:create");
  const canUpdateGroup = isCompanyOperating && can("account-group:update");
  const canDeleteGroup = isCompanyOperating && can("account-group:delete");

  const fetchGroupsPage = useCallback(
    async (pageNum = 1, append = false) => {
      if (!normalizedNature) return;
      try {
        await getPyramidGroups({
          nature: normalizedNature,
          search: searchQuery || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          companyId: queryCompanyId,
          branchId,
          all: false,
          page: pageNum,
          limit: PAGE_LIMIT,
          append,
        });
        if (!append && scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      } catch (err) {
        if (!append) {
          uiToast.error("Failed to Load Account Groups", typeof err === "string" ? err : undefined);
        }
      }
    },
    [normalizedNature, getPyramidGroups, searchQuery, statusFilter, queryCompanyId, branchId],
  );

  useEffect(() => {
    fetchGroupsPage(1, false);
  }, [fetchGroupsPage]);

  const handleLoadMore = useCallback(() => {
    if (!pyramidGroupsHasMore || pyramidGroupsIsLoadingMore) return;
    fetchGroupsPage((pyramidGroupsPage || 1) + 1, true);
  }, [pyramidGroupsHasMore, pyramidGroupsIsLoadingMore, pyramidGroupsPage, fetchGroupsPage]);

  const ensureFlatGroupsLoaded = useCallback(() => {
    if (!normalizedNature || isWorkspaceLevel) return;
    getAccountGroups({ all: true, nature: normalizedNature }).catch(() => {});
  }, [normalizedNature, isWorkspaceLevel, getAccountGroups]);

  const isLoading = getPyramidGroupsStatus === API_STATUS.LOADING;

  const statCards = useMemo(() => {
    const netStanding = formatStandingType(pyramidGroupsSummary.netBalanceType);
    return [
      {
        key: "groups",
        title: `${natureMeta.shortLabel} Groups`,
        value: pyramidGroupsSummary.totalGroups ?? 0,
        subtitle: `${pyramidGroupsSummary.rootGroups ?? 0} root · ${pyramidGroupsSummary.subgroups ?? 0} subgroups`,
        icon: FolderTree,
        color: natureMeta.statColor,
      },
      {
        key: "accounts",
        title: "Total Accounts",
        value: pyramidGroupsSummary.totalAccounts ?? 0,
        subtitle: `Under ${natureMeta.label}`,
        icon: BookOpen,
        color: "primary",
      },
      {
        key: "debit",
        title: "Total Debit",
        value: formatCurrency(pyramidGroupsSummary.totalDebit ?? 0),
        subtitle: `Credit: ${formatCurrency(pyramidGroupsSummary.totalCredit ?? 0)}`,
        icon: Wallet,
        color: "info",
      },
      {
        key: "net",
        title: `Net Standing (${netStanding})`,
        value: formatCurrency(pyramidGroupsSummary.netBalance ?? 0),
        subtitle: "Aggregate group closing balance",
        icon: Scale,
        color: netStanding === "DR" ? "success" : "warning",
      },
    ];
  }, [pyramidGroupsSummary, natureMeta]);

  const handleOpenDialog = useCallback(
    (mode, groupData = null) => {
      ensureFlatGroupsLoaded();
      setDialogState({ isOpen: true, mode, groupData });
    },
    [ensureFlatGroupsLoaded],
  );

  const handleRequestDelete = useCallback((group) => {
    setDeleteConfirm({
      isOpen: true,
      groupId: group._id,
      groupName: group.groupName,
      isDeleting: false,
    });
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteConfirm.groupId) return;
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      await deleteAccountGroup(deleteConfirm.groupId);
      uiToast.success("Account Group Deleted", `${deleteConfirm.groupName} has been removed.`);
      setDeleteConfirm({ isOpen: false, groupId: null, groupName: "", isDeleting: false });
      fetchGroupsPage(1, false);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : "Could not delete group.");
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  }, [deleteConfirm.groupId, deleteConfirm.groupName, deleteAccountGroup, fetchGroupsPage]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setSearchQuery("");
    setStatusFilter("all");
  }, []);

  if (!normalizedNature) {
    return (
      <div className="w-full h-full flex-1 flex items-center justify-center p-6 bg-bg">
        <div className="bg-surface border border-border rounded-2xl p-6 text-center space-y-3 max-w-md shadow-xs">
          <h3 className="text-base font-bold text-text">Invalid Account Type</h3>
          <p className="text-xs text-text-muted">
            Choose a valid top-level accounting classification to explore account groups.
          </p>
          <UIButton
            size="md"
            variant="primary"
            startIcon={<ArrowLeft className="size-4" />}
            onClick={() => navigate(ROUTES.LEDGER)}
          >
            Back to General Ledger
          </UIButton>
        </div>
      </div>
    );
  }

  const dialogGroupOptions = accountGroups.length > 0 ? accountGroups : pyramidGroups;
  const hasFilters = Boolean(searchInput || searchQuery || statusFilter !== "all");

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <PyramidStatCards
        cards={statCards}
        isLoading={isLoading && pyramidGroups.length === 0}
      />

      {/* ── 2. Streamlined Single-Row Filter Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <UIButton
          type="button"
          variant="outline"
          size="md"
          onClick={() => navigate(ROUTES.LEDGER)}
          className="h-10 px-2.5 text-text-muted hover:text-text shrink-0"
          title="Back to Account Types"
        >
          <ArrowLeft className="size-4" />
        </UIButton>

        <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
          <UIInput
            type="text"
            isTableSearch
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={`Search ${natureMeta.label.toLowerCase()} groups by name or code...`}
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

        <div className="w-[135px] sm:w-[150px]">
          <UISelect
            value={statusFilter}
            onChange={(val) => setStatusFilter(val || "all")}
            options={STATUS_FILTER_OPTIONS}
            placeholder="All Status"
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
            onClick={() => fetchGroupsPage(1, false)}
            className="h-10 w-10 p-0 text-text-muted hover:text-text cursor-pointer"
            title="Refresh account groups"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>

          {canCreateGroup && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-4" />}
              onClick={() => handleOpenDialog("create", null)}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs"
            >
              Add Group
            </UIButton>
          )}
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <PyramidTableShell
        scrollContainerRef={scrollContainerRef}
        onLoadMore={handleLoadMore}
        hasMore={pyramidGroupsHasMore}
        isLoading={isLoading && pyramidGroups.length === 0}
        isLoadingMore={pyramidGroupsIsLoadingMore}
        total={pyramidGroupsTotal}
        loadedCount={pyramidGroups.length}
        entityLabel={`${natureMeta.shortLabel.toLowerCase()} groups`}
      >
        <UITableHeader
          sticky
          className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
        >
          <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt h-10">
            <UITableHead sticky className="min-w-[240px]">
              Account Group
            </UITableHead>
            <UITableHead sticky className="min-w-[120px]">
              Code
            </UITableHead>
            <UITableHead sticky align="center" className="min-w-[95px]">
              Subgroups
            </UITableHead>
            <UITableHead sticky align="center" className="min-w-[100px]">
              Accounts
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[130px]">
              Debit (₹)
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[130px]">
              Credit (₹)
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[155px]">
              Net Balance
            </UITableHead>
            <UITableHead sticky align="right" className="w-[130px]">
              Actions
            </UITableHead>
          </UITableRow>
        </UITableHeader>

        <UITableBody>
          {isLoading && pyramidGroups.length === 0 ? (
            <UITableLoading colSpan={8} rows={8} />
          ) : pyramidGroups.length === 0 ? (
            <UITableEmpty
              colSpan={8}
              title={`No ${natureMeta.shortLabel.toLowerCase()} account groups found`}
              description={
                hasFilters
                  ? "Adjust your search or status filter to see more groups."
                  : `Create your first ${natureMeta.shortLabel.toLowerCase()} account group to organize ledgers.`
              }
              action={
                hasFilters ? (
                  <UIButton size="sm" variant="outline" onClick={handleResetFilters}>
                    Reset Filters
                  </UIButton>
                ) : canCreateGroup ? (
                  <UIButton
                    size="sm"
                    variant="primary"
                    startIcon={<Plus className="size-4" />}
                    onClick={() => handleOpenDialog("create", null)}
                  >
                    Create {natureMeta.shortLabel} Group
                  </UIButton>
                ) : null
              }
            />
          ) : (
            pyramidGroups.map((grp) => {
              const standing = formatStandingType(grp.netBalanceType);
              const parentName =
                typeof grp.parentGroupId === "object"
                  ? grp.parentGroupId?.groupName
                  : null;
              const isInactive = grp.status === "inactive";
              const indentPx = Math.min(grp.depth || 0, 4) * 20;

              return (
                <UITableRow
                  key={grp._id}
                  onClick={() =>
                    navigate(`${ROUTES.LEDGER}/${normalizedNature}/groups/${grp._id}`, {
                      state: { group: grp },
                    })
                  }
                  className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                >
                  <UITableCell className="py-2.5 px-3.5">
                    <div
                      className="flex items-center gap-2 min-w-0"
                      style={{ paddingLeft: `${indentPx}px` }}
                    >
                      {(grp.depth || 0) > 0 && (
                        <CornerDownRight className="size-3.5 text-text-muted shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-xs sm:text-sm text-text group-hover:text-primary transition-colors truncate">
                            {grp.groupName}
                          </span>
                          {grp.isSystemGroup && (
                            <span
                              title="System seeded group"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-alt border border-border text-[9.5px] font-semibold text-text-muted"
                            >
                              <Lock className="size-2.5" />
                              System
                            </span>
                          )}
                          {isInactive && (
                            <UIBadge variant="soft" color="error" size="xs">
                              Inactive
                            </UIBadge>
                          )}
                          {isWorkspaceLevel && !queryCompanyId && (
                            <CompanyBadge company={grp.companyId} />
                          )}
                        </div>
                        {parentName && (
                          <span className="text-[11px] text-text-muted block truncate">
                            Subgroup of {parentName}
                          </span>
                        )}
                      </div>
                    </div>
                  </UITableCell>

                  <UITableCell mono className="py-2.5 px-3.5 text-xs font-semibold text-text-muted">
                    {grp.groupCode}
                  </UITableCell>

                  <UITableCell align="center" mono className="py-2.5 px-3.5 text-xs text-text-muted">
                    {grp.subgroupCount ?? 0}
                  </UITableCell>

                  <UITableCell align="center" mono className="py-2.5 px-3.5">
                    <div className="inline-flex flex-col items-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-alt border border-border/70 text-xs font-bold text-text">
                        {grp.totalAccountCount ?? 0}
                      </span>
                      {(grp.totalAccountCount ?? 0) !== (grp.directAccountCount ?? 0) && (
                        <span className="text-[10px] text-text-muted mt-0.5">
                          {grp.directAccountCount} direct
                        </span>
                      )}
                    </div>
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
                    {formatCurrency(grp.debitTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
                    {formatCurrency(grp.creditTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5">
                    <div className="inline-flex items-center justify-end gap-1.5 font-bold text-xs sm:text-sm text-text">
                      <span>{formatCurrency(grp.netBalance ?? 0)}</span>
                      <UIBadge
                        variant="soft"
                        color={standing === "DR" ? "info" : "purple"}
                        size="xs"
                      >
                        {standing}
                      </UIBadge>
                    </div>
                  </UITableCell>

                  <UITableCell align="right" className="py-2.5 px-3.5" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center justify-end gap-1">
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<Eye />}
                        tooltip="Inspect Group Details"
                        onClick={() => handleOpenDialog("view", grp)}
                      />
                      {canUpdateGroup && !grp.isSystemGroup && (
                        <UIIconButton
                          size="xs"
                          variant="ghost"
                          icon={<Pencil />}
                          tooltip="Edit Group"
                          onClick={() => handleOpenDialog("edit", grp)}
                        />
                      )}
                      {canDeleteGroup && !grp.isSystemGroup && (
                        <UIIconButton
                          size="xs"
                          variant="ghost"
                          icon={<Trash2 />}
                          tooltip="Delete Group"
                          className="text-error hover:bg-error-soft"
                          onClick={() => handleRequestDelete(grp)}
                        />
                      )}
                      <UIIconButton
                        size="xs"
                        variant="ghost"
                        icon={<ChevronRight />}
                        tooltip="Open Accounts"
                        className="text-primary"
                        onClick={() =>
                          navigate(
                            `${ROUTES.LEDGER}/${normalizedNature}/groups/${resolveEntityId(grp)}`,
                            { state: { group: grp } },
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

      {/* Group Create / Edit / View Dialog */}
      <AccountGroupDialog
        isOpen={dialogState.isOpen}
        onClose={() => setDialogState((prev) => ({ ...prev, isOpen: false }))}
        mode={dialogState.mode}
        groupData={dialogState.groupData}
        accountGroups={dialogGroupOptions}
        defaultNature={normalizedNature}
        lockNature
        onSubmitCreate={createAccountGroup}
        onSubmitUpdate={updateAccountGroup}
        onSuccess={() => fetchGroupsPage(1, false)}
      />

      {/* Delete Confirmation */}
      <UIConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({ isOpen: false, groupId: null, groupName: "", isDeleting: false })
        }
        onConfirm={handleConfirmDelete}
        title="Delete Account Group?"
        description="Any accounts under this group must be moved or deleted before removing the group."
        itemName={deleteConfirm.groupName}
        intent="danger"
        confirmText="Delete Group"
        isLoading={deleteConfirm.isDeleting}
      />
    </div>
  );
};

export default LedgerGroupsDesktopPage;
