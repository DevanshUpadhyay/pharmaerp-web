// src/features/finance/chart-of-accounts/account-groups/components/AccountGroupDialog.jsx

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderTree,
  Folder,
  CheckCircle2,
  FileText,
  Hash,
  GitBranch,
  Lock,
  Copy,
  Check,
  ExternalLink,
  Edit3,
  Layers,
  CornerDownRight,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIInput,
  UISelect,
  UIButton,
  UIAlert,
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
  uiToast,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDateTime } from "@/utils";
import ledgerService from "@/features/finance/ledger/services/ledgerService";
import {
  getAccountNatureMeta,
  normalizeAccountNature,
  resolveEntityId,
  formatStandingType,
} from "@/features/finance/ledger/constants/accountNatureMeta";

const NATURE_OPTIONS = [
  { label: "Select Nature...", value: "" },
  { label: "Asset (Assets & Receivables)", value: "ASSET" },
  { label: "Liability (Payables & Obligations)", value: "LIABILITY" },
  { label: "Income (Revenue & Sales)", value: "INCOME" },
  { label: "Expense (Operating & Direct Costs)", value: "EXPENSE" },
  { label: "Equity (Capital & Retained Earnings)", value: "EQUITY" },
];

const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

const INITIAL_FORM = {
  groupName: "",
  groupCode: "",
  parentGroupId: "",
  nature: "",
  description: "",
  status: "active",
};

const buildInitialForm = ({ mode, groupData, normalizedDefaultNature }) => {
  if ((mode === "edit" || mode === "view") && groupData) {
    return {
      groupName: groupData.groupName || groupData.name || "",
      groupCode: groupData.groupCode || groupData.code || "",
      parentGroupId: resolveEntityId(groupData.parentGroupId),
      nature: groupData.nature ? String(groupData.nature).toUpperCase() : "",
      description: groupData.description || "",
      status: groupData.status || "active",
    };
  }
  return {
    ...INITIAL_FORM,
    nature: normalizedDefaultNature,
  };
};

const formatActor = (userObj, fallback = "System") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const AccountGroupDialogContent = ({
  onClose,
  mode = "create",
  groupData = null,
  accountGroups = [],
  defaultNature = "",
  lockNature = false,
  canEdit = false,
  onSubmitCreate,
  onSubmitUpdate,
  onSwitchMode,
  onSuccess,
}) => {
  const navigate = useNavigate();

  const normalizedDefaultNature = defaultNature
    ? String(defaultNature).trim().toUpperCase()
    : "";

  const accountsScrollRef = useRef(null);
  const [formData, setFormData] = useState(() =>
    buildInitialForm({ mode, accountGroupsData: undefined, groupData, normalizedDefaultNature })
  );
  const [formErrors, setFormErrors] = useState({});
  const [activeViewTab, setActiveViewTab] = useState("overview");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [childrenFetchState, setChildrenFetchState] = useState({
    groupId: null,
    childGroups: [],
    accounts: [],
    totalAccounts: 0,
    page: 1,
    hasMore: false,
    isLoadingMore: false,
    error: null,
  });

  const isView = mode === "view";
  const isEdit = mode === "edit";
  const isCreate = mode === "create";
  const isSystemGroup = Boolean(groupData?.isSystemGroup);
  const currentGroupId = resolveEntityId(groupData);

  // Fetch child subgroups & direct accounts in view mode for rich inspection
  useEffect(() => {
    if (!isView || !currentGroupId) return;
    let active = true;
    ledgerService
      .getPyramidGroupAccounts(currentGroupId, {
        page: 1,
        limit: 25,
        includeSubgroups: false,
      })
      .then((res) => {
        if (!active) return;
        const payload = res.data?.data || res.data || {};
        const rows = Array.isArray(payload.accounts) ? payload.accounts : [];
        const total = Number(payload.total || rows.length);
        setChildrenFetchState({
          groupId: currentGroupId,
          childGroups: Array.isArray(payload.childGroups) ? payload.childGroups : [],
          accounts: rows,
          totalAccounts: total,
          page: 1,
          hasMore: rows.length < total,
          isLoadingMore: false,
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setChildrenFetchState({
          groupId: currentGroupId,
          childGroups: [],
          accounts: [],
          totalAccounts: 0,
          page: 1,
          hasMore: false,
          isLoadingMore: false,
          error: null,
        });
      });

    return () => {
      active = false;
    };
  }, [isView, currentGroupId]);

  const handleLoadMoreAccounts = useCallback(async () => {
    if (
      !currentGroupId ||
      childrenFetchState.groupId !== currentGroupId ||
      childrenFetchState.isLoadingMore ||
      !childrenFetchState.hasMore
    ) {
      return;
    }
    const nextPage = (childrenFetchState.page || 1) + 1;
    setChildrenFetchState((prev) => ({ ...prev, isLoadingMore: true }));
    try {
      const res = await ledgerService.getPyramidGroupAccounts(currentGroupId, {
        page: nextPage,
        limit: 25,
        includeSubgroups: false,
      });
      const payload = res.data?.data || res.data || {};
      const nextRows = Array.isArray(payload.accounts) ? payload.accounts : [];
      const total = Number(payload.total || 0);
      setChildrenFetchState((prev) => {
        if (prev.groupId !== currentGroupId) return prev;
        const merged = [...prev.accounts, ...nextRows];
        return {
          ...prev,
          accounts: merged,
          totalAccounts: total || merged.length,
          page: nextPage,
          hasMore: nextRows.length > 0 && merged.length < (total || merged.length),
          isLoadingMore: false,
        };
      });
    } catch {
      setChildrenFetchState((prev) => ({ ...prev, isLoadingMore: false }));
    }
  }, [currentGroupId, childrenFetchState]);

  const parentGroupOptions = useMemo(() => {
    const opts = [{ label: "None (Primary / Root Group)", value: "" }];
    const activeNature = formData.nature ? String(formData.nature).toUpperCase() : "";

    (accountGroups || []).forEach((g) => {
      const gId = resolveEntityId(g);
      const gNature = g.nature ? String(g.nature).toUpperCase() : "";
      if (gId && gId !== currentGroupId && (!activeNature || !gNature || gNature === activeNature)) {
        opts.push({
          label: `${g.groupName || g.name} (${g.nature || "Group"})`,
          value: gId,
        });
      }
    });
    return opts;
  }, [accountGroups, currentGroupId, formData.nature]);

  const parentGroupObj = useMemo(() => {
    if (!formData.parentGroupId) return null;
    if (
      groupData?.parentGroupId &&
      typeof groupData.parentGroupId === "object" &&
      resolveEntityId(groupData.parentGroupId) === formData.parentGroupId
    ) {
      return groupData.parentGroupId;
    }
    return (
      (accountGroups || []).find(
        (g) => String(resolveEntityId(g)) === String(formData.parentGroupId)
      ) || null
    );
  }, [accountGroups, formData.parentGroupId, groupData]);

  const fallbackChildGroups = useMemo(() => {
    if (!currentGroupId) return [];
    return (accountGroups || []).filter(
      (g) => String(resolveEntityId(g.parentGroupId)) === String(currentGroupId)
    );
  }, [accountGroups, currentGroupId]);

  const isLoadingChildren = Boolean(
    isView && currentGroupId && childrenFetchState.groupId !== currentGroupId
  );
  const resolvedChildGroups =
    childrenFetchState.groupId === currentGroupId &&
    childrenFetchState.childGroups.length > 0
      ? childrenFetchState.childGroups
      : fallbackChildGroups;
  const resolvedAccounts =
    childrenFetchState.groupId === currentGroupId ? childrenFetchState.accounts : [];
  const totalDirectAccounts =
    childrenFetchState.groupId === currentGroupId ? childrenFetchState.totalAccounts : 0;
  const hasMoreAccounts =
    childrenFetchState.groupId === currentGroupId ? childrenFetchState.hasMore : false;
  const isLoadingMoreAccounts =
    childrenFetchState.groupId === currentGroupId ? childrenFetchState.isLoadingMore : false;

  const handleFieldChange = (name, val) => {
    if (name === "nature" && (isEdit || (lockNature && normalizedDefaultNature && isCreate))) {
      return;
    }
    setFormData((prev) => {
      const next = { ...prev, [name]: val };
      if (name === "parentGroupId" && val) {
        const parent = (accountGroups || []).find(
          (g) => String(resolveEntityId(g)) === String(val)
        );
        if (parent?.nature && !next.nature) {
          next.nature = String(parent.nature).toUpperCase();
        }
      }
      return next;
    });

    setFormErrors((prev) => ({ ...prev, [name]: "", submit: "" }));
  };

  const handleCopy = (text, key) => {
    if (!text || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const validate = () => {
    const errors = {};
    if (!formData.groupName.trim()) {
      errors.groupName = "Group name is required";
    } else if (formData.groupName.trim().length < 2) {
      errors.groupName = "Group name must be at least 2 characters";
    }

    if (isCreate && !formData.groupCode.trim()) {
      errors.groupCode = "Group code is required (min 2 chars)";
    } else if (isCreate && formData.groupCode.trim().length < 2) {
      errors.groupCode = "Group code must be at least 2 characters";
    }

    if (isCreate && !formData.nature) {
      errors.nature = "Nature classification is required";
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      uiToast.error("Validation Error", "Please fix the highlighted fields.");
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    try {
      if (isCreate) {
        const createPayload = {
          groupName: formData.groupName.trim(),
          groupCode: formData.groupCode.trim().toUpperCase(),
          parentGroupId: formData.parentGroupId || null,
          nature: formData.nature,
          description: formData.description.trim(),
          status: formData.status || "active",
        };
        await onSubmitCreate?.(createPayload);
        uiToast.success(
          "Group Created",
          `Account group "${createPayload.groupName}" has been created.`
        );
      } else if (isEdit && currentGroupId) {
        // Strictly match updateAccountGroupSchema (groupCode & nature are immutable)
        const updatePayload = {
          groupName: formData.groupName.trim(),
          parentGroupId: formData.parentGroupId || null,
          description: formData.description.trim(),
          status: formData.status || "active",
        };
        await onSubmitUpdate?.(currentGroupId, updatePayload);
        uiToast.success(
          "Group Updated",
          `Changes saved for "${updatePayload.groupName}".`
        );
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const errMsg =
        typeof err === "string"
          ? err
          : err?.message || "Failed to save account group.";
      setServerError(errMsg);
      uiToast.error("Save Failed", errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resolvedNature =
    normalizeAccountNature(formData.nature || groupData?.nature || normalizedDefaultNature) ||
    "ASSET";
  const natureMeta = getAccountNatureMeta(resolvedNature);

  const hasPyramidRollups =
    groupData &&
    (groupData.totalAccountCount !== undefined ||
      groupData.netBalance !== undefined ||
      groupData.debitTotal !== undefined);

  const rolledStanding = formatStandingType(
    groupData?.netBalanceType || natureMeta.normalBalance
  );
  const directStanding = formatStandingType(
    groupData?.directNetBalanceType || natureMeta.normalBalance
  );

  const handleOpenGroupAccounts = (targetGrpId = currentGroupId, targetGrp = groupData) => {
    if (!targetGrpId) return;
    onClose?.();
    navigate(`${ROUTES.LEDGER}/${resolvedNature}/groups/${targetGrpId}`, {
      state: { group: targetGrp },
    });
  };

  const handleOpenAccountStatement = (acc) => {
    const accId = resolveEntityId(acc);
    if (!accId) return;
    onClose?.();
    navigate(
      ROUTES.LEDGER_ACCOUNT_ENTRIES(
        acc.accountNature || resolvedNature,
        currentGroupId || "all",
        accId
      ),
      { state: { account: acc, group: groupData } }
    );
  };

  const title = isCreate
    ? "Create Account Group"
    : isEdit
      ? "Edit Account Group"
      : "Account Group Details & Rollups";

  const subtitle = isCreate
    ? "Define a primary or child ledger group under your Chart of Accounts hierarchy."
    : isEdit
      ? "Modify group name, parent nesting, description, or active standing."
      : "Inspect Chart of Accounts group hierarchy, rolled balances, and linked accounts.";

  return (
    <>
      {/* Header matching Employee & Salary Dialog proportions */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>{title}</UIModalTitle>
          {formData.groupCode && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {formData.groupCode.toUpperCase()}
            </span>
          )}
          <UIBadge size="xs" color={natureMeta.badgeColor} variant="soft">
            {formData.nature || natureMeta.nature}
          </UIBadge>
          <UIBadge
            size="xs"
            color={isCreate ? "info" : isEdit ? "warning" : "success"}
            variant="soft"
          >
            {isCreate ? "NEW GROUP" : isEdit ? "EDITING" : "GROUP PROFILE"}
          </UIBadge>
          {isSystemGroup && (
            <UIBadge size="xs" color="neutral" variant="outline">
              <Lock className="size-3" />
              System Group
            </UIBadge>
          )}
        </div>
        <UIModalDescription>{subtitle}</UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {/* Group Preview Identity Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <FolderTree className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate leading-snug">
                  {formData.groupName?.trim() || "New Account Group"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {formData.groupCode?.trim().toUpperCase() || "GRP-AUTO"}
                  </span>
                  <UIBadge
                    variant="dot"
                    size="xs"
                    color={formData.status === "inactive" ? "error" : "success"}
                  >
                    {formData.status === "inactive" ? "Inactive" : "Active"}
                  </UIBadge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Nature
                </div>
                <div className="font-semibold text-text truncate mt-0.5">
                  {formData.nature || natureMeta.nature}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Hierarchy
                </div>
                <div className="font-medium text-text truncate mt-0.5 inline-flex items-center gap-1">
                  <GitBranch className="size-3 shrink-0 text-text-muted" />
                  <span>{formData.parentGroupId ? "Subgroup" : "Primary Root"}</span>
                </div>
              </div>
              <div className="col-span-2 min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Parent Group
                </div>
                <div className="font-medium text-text truncate mt-0.5">
                  {parentGroupObj?.groupName || "None (Top-Level Nature Root)"}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">
                  {hasPyramidRollups && !isCreate ? "Rolled Net Standing" : "Normal Rule"}
                </span>
                {hasPyramidRollups && !isCreate ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-text">
                      {formatCurrency(groupData.netBalance ?? 0)}
                    </span>
                    <UIBadge
                      size="xs"
                      variant="soft"
                      color={rolledStanding === "DR" ? "info" : "warning"}
                    >
                      {rolledStanding}
                    </UIBadge>
                  </div>
                ) : (
                  <span className="text-xs font-bold text-text">{natureMeta.normalLabel}</span>
                )}
              </div>
            </div>
          </div>

          {/* 2x2 Rollup KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Accounts</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {hasPyramidRollups
                  ? `${groupData.totalAccountCount ?? groupData.directAccountCount ?? 0}`
                  : resolvedAccounts.length || "0"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Subgroups</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                {hasPyramidRollups
                  ? `${groupData.subgroupCount ?? resolvedChildGroups.length}`
                  : resolvedChildGroups.length}
              </div>
            </div>
            {hasPyramidRollups && (
              <>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Rolled Debit</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-primary">
                    {formatCurrency(groupData.debitTotal ?? 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Rolled Credit</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-warning">
                    {formatCurrency(groupData.creditTotal ?? 0)}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Quick Copy */}
          {(groupData?.groupCode || currentGroupId) && (
            <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                Quick Copy Details
              </div>
              <div className="flex flex-wrap gap-1.5">
                {groupData?.groupCode && (
                  <button
                    type="button"
                    onClick={() => handleCopy(groupData.groupCode, "grpCode")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                  >
                    {copiedKey === "grpCode" ? (
                      <Check className="size-3 text-success" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <strong className="font-mono text-text">{groupData.groupCode}</strong>
                  </button>
                )}
                {currentGroupId && (
                  <button
                    type="button"
                    onClick={() => handleCopy(currentGroupId, "grpId")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                  >
                    {copiedKey === "grpId" ? (
                      <Check className="size-3 text-success" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <strong className="font-mono text-text">
                      ID: {String(currentGroupId).slice(-6)}
                    </strong>
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Right Fixed-Height Detail / Form Column (Table tabs scroll strictly inside table) */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 h-full flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {serverError && (
            <UIAlert variant="error" className="shrink-0" onDismiss={() => setServerError(null)}>
              {serverError}
            </UIAlert>
          )}

          {isView && groupData ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4">
              <UITabs
                activeTab={activeViewTab}
                onChange={setActiveViewTab}
                size="sm"
                className="shrink-0"
                tabs={[
                  {
                    id: "overview",
                    label: "Hierarchy & Classification",
                    icon: <FolderTree className="size-3.5" />,
                  },
                  {
                    id: "children",
                    label: "Subgroups & Linked Accounts",
                    icon: <Layers className="size-3.5" />,
                    badge:
                      resolvedChildGroups.length + (totalDirectAccounts || resolvedAccounts.length) ||
                      undefined,
                  },
                ]}
              />

              {activeViewTab === "overview" ? (
                <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <UIKeyValueList
                      title="Account Group Model Details"
                      layout="bordered"
                      size="sm"
                      items={[
                        { label: "Group Name", value: groupData.groupName || "—" },
                        {
                          label: "Group Code",
                          value: groupData.groupCode || "—",
                          mono: true,
                          copyable: Boolean(groupData.groupCode),
                        },
                        { label: "Nature", value: resolvedNature },
                        {
                          label: "Hierarchy Tier",
                          value: formData.parentGroupId
                            ? "Subgroup (Nested)"
                            : "Primary Root Group",
                        },
                        {
                          label: "Parent Group",
                          value: parentGroupObj?.groupName
                            ? `${parentGroupObj.groupName}${
                                parentGroupObj.groupCode ? ` (${parentGroupObj.groupCode})` : ""
                              }`
                            : "Root (None)",
                        },
                        {
                          label: "Control Type",
                          value: isSystemGroup
                            ? "System Protected Group"
                            : "User Defined Group",
                        },
                        {
                          label: "Status",
                          value: groupData.status === "inactive" ? "Inactive" : "Active",
                        },
                      ]}
                    />

                    <UIKeyValueList
                      title="Balances, Hierarchy Rollup & Audit"
                      layout="bordered"
                      size="sm"
                      items={[
                        {
                          label: "Direct Accounts / Total Rolled",
                          value: hasPyramidRollups
                            ? `${groupData.directAccountCount ?? 0} direct · ${
                                groupData.totalAccountCount ?? 0
                              } total`
                            : `${resolvedAccounts.length} direct`,
                          mono: true,
                        },
                        {
                          label: "Direct Group Balance",
                          value: hasPyramidRollups
                            ? `${formatCurrency(
                                groupData.directNetBalance ?? 0
                              )} ${directStanding}`
                            : "Open Group Accounts for live balance",
                          mono: Boolean(hasPyramidRollups),
                        },
                        {
                          label: "Rolled-Up Standing",
                          value: hasPyramidRollups
                            ? `${formatCurrency(
                                groupData.netBalance ?? 0
                              )} ${rolledStanding}`
                            : "—",
                          mono: Boolean(hasPyramidRollups),
                        },
                        {
                          label: "Company Scope",
                          value:
                            typeof groupData.companyId === "object"
                              ? groupData.companyId?.name || "—"
                              : "—",
                        },
                        { label: "Created By", value: formatActor(groupData.createdBy) },
                        {
                          label: "Created At (IST)",
                          value: groupData.createdAt
                            ? formatISTDateTime(groupData.createdAt)
                            : "—",
                          mono: true,
                        },
                        {
                          label: "Updated At (IST)",
                          value: groupData.updatedAt
                            ? formatISTDateTime(groupData.updatedAt)
                            : "—",
                          mono: true,
                        },
                      ]}
                    />
                  </div>

                  {/* Description Box */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <FileText className="size-3.5" />
                      <span>Description & Purpose</span>
                    </div>
                    <p className="text-xs text-text-muted bg-surface-alt/50 border border-border/60 rounded-lg p-3 leading-relaxed">
                      {groupData.description ||
                        "No custom description specified for this account group."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-hidden">
                  {/* Child Subgroups Section (pinned, never scrolls away table) */}
                  <div className="shrink-0 rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                        <GitBranch className="size-3.5 text-primary" />
                        Child Subgroups ({resolvedChildGroups.length})
                      </span>
                    </div>
                    {isLoadingChildren ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <UISkeleton className="h-11 rounded-xl" />
                        <UISkeleton className="h-11 rounded-xl" />
                      </div>
                    ) : resolvedChildGroups.length === 0 ? (
                      <p className="text-xs text-text-muted">
                        No nested subgroups directly under this group.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-24 overflow-y-auto auto-hide-scrollbar pr-0.5">
                        {resolvedChildGroups.map((cg) => (
                          <button
                            key={cg._id}
                            type="button"
                            onClick={() => handleOpenGroupAccounts(cg._id, cg)}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-alt/40 hover:bg-surface-hover px-3 py-2 text-left transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CornerDownRight className="size-3.5 text-text-muted shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-text truncate">
                                  {cg.groupName}
                                </div>
                                <div className="text-[10.5px] font-mono text-text-muted">
                                  {cg.groupCode}
                                </div>
                              </div>
                            </div>
                            <ExternalLink className="size-3.5 text-primary shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Direct Accounts Table (strictly internal scroll + floating overlay scrollbar) */}
                  <UIScrollableTableCard
                    scrollContainerRef={accountsScrollRef}
                    className="flex-1 min-h-0"
                    header={
                      <>
                        <span className="font-bold text-text flex items-center gap-2">
                          <Folder className="size-4 text-primary" />
                          Direct Accounts in {groupData.groupName} ({resolvedAccounts.length}
                          {totalDirectAccounts > resolvedAccounts.length
                            ? ` of ${totalDirectAccounts}`
                            : ""}
                          )
                        </span>
                        <UIButton
                          size="xs"
                          variant="outline"
                          onClick={() => handleOpenGroupAccounts()}
                          startIcon={<ExternalLink className="size-3" />}
                        >
                          Open Group Directory
                        </UIButton>
                      </>
                    }
                    afterTable={
                      <UIInfiniteScroll
                        onLoadMore={handleLoadMoreAccounts}
                        hasMore={hasMoreAccounts}
                        isLoading={isLoadingMoreAccounts}
                        rootRef={accountsScrollRef}
                        endMessage={
                          resolvedAccounts.length > 0 ? (
                            <span className="font-mono text-[11px] text-text-muted select-none">
                              Showing {resolvedAccounts.length} of{" "}
                              {totalDirectAccounts || resolvedAccounts.length} account(s)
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
                        <UITableHead sticky className="min-w-[200px]">Account Name</UITableHead>
                        <UITableHead sticky className="min-w-[120px]">Code</UITableHead>
                        <UITableHead sticky align="right" className="min-w-[115px]">Debit</UITableHead>
                        <UITableHead sticky align="right" className="min-w-[115px]">Credit</UITableHead>
                        <UITableHead sticky align="right" className="min-w-[135px]">Balance</UITableHead>
                      </UITableRow>
                    </UITableHeader>
                    <UITableBody>
                      {isLoadingChildren ? (
                        <UITableLoading colSpan={5} rows={6} />
                      ) : resolvedAccounts.length === 0 ? (
                        <UITableEmpty
                          colSpan={5}
                          title="No direct accounts assigned"
                          description="No ledger accounts belong directly to this group."
                        />
                      ) : (
                        resolvedAccounts.map((acc) => (
                          <UITableRow
                            key={acc._id}
                            onClick={() => handleOpenAccountStatement(acc)}
                            className="hover:bg-surface-alt/50 cursor-pointer"
                          >
                            <UITableCell className="py-2.5 px-4 font-semibold text-text text-xs">
                              {acc.accountName}
                            </UITableCell>
                            <UITableCell mono className="py-2.5 px-4 text-text-muted text-xs">
                              {acc.accountCode}
                            </UITableCell>
                            <UITableCell
                              align="right"
                              mono
                              className="py-2.5 px-4 text-primary text-xs"
                            >
                              {formatCurrency(acc.debitTotal ?? 0)}
                            </UITableCell>
                            <UITableCell
                              align="right"
                              mono
                              className="py-2.5 px-4 text-warning text-xs"
                            >
                              {formatCurrency(acc.creditTotal ?? 0)}
                            </UITableCell>
                            <UITableCell
                              align="right"
                              mono
                              className="py-2.5 px-4 font-bold text-text text-xs whitespace-nowrap"
                            >
                              {formatCurrency(acc.balance ?? 0)}{" "}
                              <span className="text-[10px] text-text-muted">
                                {formatStandingType(acc.balanceType)}
                              </span>
                            </UITableCell>
                          </UITableRow>
                        ))
                      )}
                    </UITableBody>
                  </UIScrollableTableCard>
                </div>
              )}
            </div>
          ) : (
            <form
              id="group-dialog-form"
              onSubmit={handleSubmit}
              className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5"
            >
              <div className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  <FolderTree className="size-3.5" />
                  Group Identity & Classification
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2 min-w-0">
                    <UIInput
                      label="Group Name *"
                      placeholder="e.g. Current Assets, Bank Accounts, Direct Expenses"
                      value={formData.groupName}
                      onChange={(e) => handleFieldChange("groupName", e.target.value)}
                      error={formErrors.groupName}
                    />
                  </div>

                  <div className="min-w-0">
                    <UIInput
                      label={isEdit ? "Group Code (Locked)" : "Group Code *"}
                      placeholder="e.g. CA, BANK, DE"
                      value={formData.groupCode}
                      onChange={(e) =>
                        handleFieldChange("groupCode", e.target.value.toUpperCase())
                      }
                      disabled={isEdit}
                      error={formErrors.groupCode}
                      startIcon={<Hash className="size-3.5 text-text-muted" />}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="min-w-0">
                    <UISelect
                      label="Parent Group (Hierarchy)"
                      value={formData.parentGroupId}
                      onChange={(val) => handleFieldChange("parentGroupId", val)}
                      options={parentGroupOptions}
                      placeholder="Select Parent Group..."
                      isSearchable
                    />
                  </div>

                  <div className="min-w-0">
                    <UISelect
                      label={
                        isEdit
                          ? "Nature Classification (Locked)"
                          : "Nature Classification *"
                      }
                      value={formData.nature}
                      onChange={(val) => handleFieldChange("nature", val)}
                      options={NATURE_OPTIONS}
                      disabled={Boolean(
                        isEdit || (lockNature && normalizedDefaultNature && isCreate)
                      )}
                      error={formErrors.nature}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                  <FileText className="size-3.5" />
                  Description & Status
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2 min-w-0">
                    <UIInput
                      label="Description (Optional)"
                      placeholder="Brief description of this group's accounting purpose..."
                      value={formData.description}
                      onChange={(e) => handleFieldChange("description", e.target.value)}
                    />
                  </div>

                  <div className="min-w-0">
                    <UISelect
                      label="Status"
                      value={formData.status}
                      onChange={(val) => handleFieldChange("status", val)}
                      options={STATUS_OPTIONS}
                    />
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Footer matching Employee & Salary Dialog proportions */}
      <UIModalFooter className="shrink-0 justify-between">
        {isView && groupData ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<Layers className="size-3.5 text-primary" />}
                onClick={() => handleOpenGroupAccounts()}
              >
                Open Group Accounts
              </UIButton>
            </div>
            <div className="flex items-center gap-2">
              {canEdit && !isSystemGroup && onSwitchMode && (
                <UIButton
                  variant="outline"
                  size="sm"
                  startIcon={<Edit3 className="size-3.5" />}
                  onClick={() => onSwitchMode("edit")}
                >
                  Edit Group
                </UIButton>
              )}
              <UIButton variant="primary" size="sm" onClick={onClose}>
                Close
              </UIButton>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs text-text-muted hidden sm:block">
              Hierarchy:{" "}
              <strong className="text-text">
                {formData.parentGroupId ? "Subgroup" : "Primary Root Group"}
              </strong>{" "}
              · Nature: <strong className="text-text">{formData.nature || "Not Set"}</strong>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </UIButton>
              <UIButton
                variant="primary"
                type="submit"
                form="group-dialog-form"
                isLoading={isSubmitting}
                startIcon={<CheckCircle2 className="size-4" />}
              >
                {isCreate ? "Create Group" : "Save Changes"}
              </UIButton>
            </div>
          </>
        )}
      </UIModalFooter>
    </>
  );
};

export function AccountGroupDialog(props) {
  const { isOpen, onClose, mode = "create", groupData = null, defaultNature = "" } = props;
  const dialogKey = `${mode}-${resolveEntityId(groupData) || "new"}-${defaultNature || ""}`;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && <AccountGroupDialogContent key={dialogKey} {...props} />}
    </UIModal>
  );
}

export default AccountGroupDialog;
