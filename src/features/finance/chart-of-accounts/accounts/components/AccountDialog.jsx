// src/features/finance/chart-of-accounts/accounts/components/AccountDialog.jsx

import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderTree,
  Folder,
  CheckCircle2,
  FileText,
  Hash,
  Scale,
  Lock,
  Copy,
  Check,
  BookOpen,
  Edit3,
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
  uiToast,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDateTime } from "@/utils";
import {
  getAccountNatureMeta,
  resolveEntityId,
  formatStandingType,
} from "@/features/finance/ledger/constants/accountNatureMeta";

const ALL_CATEGORY_OPTIONS = [
  { label: "Customer Ledger Account", value: "CUSTOMER" },
  { label: "Supplier Ledger Account", value: "SUPPLIER" },
  { label: "Bank Account", value: "BANK" },
  { label: "Cash Account", value: "CASH" },
  { label: "Stock / Inventory Account", value: "INVENTORY" },
  { label: "Purchase Account", value: "PURCHASE" },
  { label: "Sales Account", value: "SALES" },
  { label: "GST / Tax Account", value: "GST" },
  { label: "Expense Account", value: "EXPENSE" },
  { label: "Income Account", value: "INCOME" },
  { label: "Shop & Fixed Assets", value: "FIXED_ASSET" },
  { label: "Other Liability", value: "LIABILITY" },
  { label: "Capital / Owner's Equity", value: "EQUITY" },
];

const CATEGORY_MAP_BY_NATURE = {
  ASSET: ["CASH", "BANK", "CUSTOMER", "INVENTORY", "FIXED_ASSET", "GST"],
  LIABILITY: ["SUPPLIER", "GST", "LIABILITY"],
  INCOME: ["SALES", "INCOME"],
  EXPENSE: ["PURCHASE", "EXPENSE"],
  EQUITY: ["EQUITY"],
};

const BALANCE_TYPE_OPTIONS = [
  { label: "Debit (Dr)", value: "dr" },
  { label: "Credit (Cr)", value: "cr" },
];

const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

const INITIAL_FORM = {
  accountName: "",
  accountCode: "",
  accountGroupId: "",
  accountNature: "",
  accountCategory: "",
  openingBalance: "",
  openingBalanceType: "dr",
  status: "active",
};

const resolveGroupDerivedDefaults = (groupId, accountGroups = []) => {
  const group = (accountGroups || []).find((g) => (g._id || g.id) === groupId);
  if (!group || !group.nature) return {};

  const nat = String(group.nature).toUpperCase();
  const groupNameNorm = String(group.groupName || group.name || "").toLowerCase();
  let accountCategory;
  if (groupNameNorm.includes("bank")) accountCategory = "BANK";
  else if (groupNameNorm.includes("cash")) accountCategory = "CASH";
  else if (groupNameNorm.includes("customer") || groupNameNorm.includes("debtor"))
    accountCategory = "CUSTOMER";
  else if (groupNameNorm.includes("supplier") || groupNameNorm.includes("creditor"))
    accountCategory = "SUPPLIER";
  else if (groupNameNorm.includes("inventory") || groupNameNorm.includes("stock"))
    accountCategory = "INVENTORY";
  else if (groupNameNorm.includes("purchase")) accountCategory = "PURCHASE";
  else if (groupNameNorm.includes("sale")) accountCategory = "SALES";
  else if (groupNameNorm.includes("tax") || groupNameNorm.includes("gst"))
    accountCategory = "GST";
  else accountCategory = nat === "ASSET" ? "FIXED_ASSET" : nat;

  return {
    accountNature: nat,
    accountCategory,
  };
};

const buildInitialForm = ({ mode, accountData, defaultGroupId, accountGroups }) => {
  if ((mode === "edit" || mode === "view") && accountData) {
    const groupId = resolveEntityId(accountData.accountGroupId);
    return {
      accountName: accountData.accountName || accountData.name || "",
      accountCode: accountData.accountCode || accountData.code || "",
      accountGroupId: groupId,
      accountNature: accountData.accountNature || accountData.type || "",
      accountCategory: accountData.accountCategory || accountData.category || "",
      openingBalance:
        accountData.openingBalance !== undefined && accountData.openingBalance !== null
          ? String(accountData.openingBalance)
          : "",
      openingBalanceType: String(accountData.openingBalanceType || "dr").toLowerCase(),
      status: accountData.status || "active",
    };
  }

  const groupId = defaultGroupId ? String(defaultGroupId) : "";
  const derivedDefaults = groupId
    ? resolveGroupDerivedDefaults(groupId, accountGroups)
    : {};
  const defaultBalanceType =
    derivedDefaults.accountNature &&
    !["ASSET", "EXPENSE"].includes(derivedDefaults.accountNature)
      ? "cr"
      : "dr";

  return {
    ...INITIAL_FORM,
    accountGroupId: groupId,
    openingBalanceType: defaultBalanceType,
    ...derivedDefaults,
  };
};

const formatActor = (userObj, fallback = "System") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const AccountDialogContent = ({
  onClose,
  mode = "create",
  accountData = null,
  accountGroups = [],
  defaultGroupId = "",
  canEdit = false,
  onSubmitCreate,
  onSubmitUpdate,
  onSwitchMode,
  onSuccess,
}) => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(() =>
    buildInitialForm({ mode, accountData, defaultGroupId, accountGroups })
  );
  const [formErrors, setFormErrors] = useState({});
  const [activeTab, setActiveTab] = useState("classification");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  const isView = mode === "view";
  const isEdit = mode === "edit";
  const isCreate = mode === "create";
  const isSystemAccount = Boolean(accountData?.isSystemAccount);

  const groupOptions = useMemo(() => {
    const opts = [{ label: "Select Account Group...", value: "" }];
    (accountGroups || []).forEach((g) => {
      opts.push({
        label: `${g.groupName || g.name} (${g.nature || "Group"})`,
        value: g._id || g.id,
      });
    });
    return opts;
  }, [accountGroups]);

  const selectedGroupObj = useMemo(() => {
    if (accountData?.accountGroupId && typeof accountData.accountGroupId === "object") {
      const dataGrpId = resolveEntityId(accountData.accountGroupId);
      if (dataGrpId === formData.accountGroupId) return accountData.accountGroupId;
    }
    return (accountGroups || []).find(
      (g) => String(g._id || g.id) === String(formData.accountGroupId)
    );
  }, [accountGroups, formData.accountGroupId, accountData]);

  const derivedNature = useMemo(() => {
    if (!formData.accountGroupId) return formData.accountNature || "";
    return selectedGroupObj?.nature
      ? String(selectedGroupObj.nature).toUpperCase()
      : formData.accountNature || "";
  }, [formData.accountGroupId, formData.accountNature, selectedGroupObj]);

  const natureMeta = getAccountNatureMeta(derivedNature || "ASSET");
  const NatureIcon = natureMeta.icon || Folder;

  const categoryOptions = useMemo(() => {
    const allowedCategories = derivedNature
      ? CATEGORY_MAP_BY_NATURE[derivedNature] || []
      : [];
    if (allowedCategories.length === 0) {
      return [{ label: "Select Category...", value: "" }, ...ALL_CATEGORY_OPTIONS];
    }
    const filtered = ALL_CATEGORY_OPTIONS.filter((opt) =>
      allowedCategories.includes(opt.value)
    );
    return [{ label: "Select Category...", value: "" }, ...filtered];
  }, [derivedNature]);

  const handleFieldChange = (name, val) => {
    setFormData((prev) => {
      const nextData = { ...prev, [name]: val };
      if (name === "accountGroupId") {
        const derived = resolveGroupDerivedDefaults(val, accountGroups);
        if (isCreate) {
          Object.assign(nextData, derived);
        } else if (derived.accountNature) {
          nextData.accountNature = derived.accountNature;
        }
      }
      return nextData;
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
    if (!formData.accountName.trim()) {
      errors.accountName = "Account name is required";
    } else if (formData.accountName.trim().length < 2) {
      errors.accountName = "Account name must be at least 2 characters";
    }

    if (isCreate && !formData.accountCode.trim()) {
      errors.accountCode = "Account code is required (min 2 chars)";
    } else if (isCreate && formData.accountCode.trim().length < 2) {
      errors.accountCode = "Account code must be at least 2 characters";
    }

    if (!formData.accountGroupId) {
      errors.accountGroupId = "Account group is required";
    }

    if (isCreate && !formData.accountCategory) {
      errors.accountCategory = "Account category is required";
    }

    if (Number(formData.openingBalance) < 0) {
      errors.openingBalance = "Opening balance cannot be negative";
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      if (errors.openingBalance && !errors.accountName && !errors.accountCode && !errors.accountGroupId && !errors.accountCategory) {
        setActiveTab("balance");
      } else {
        setActiveTab("classification");
      }
      uiToast.error("Validation Error", "Please fix the highlighted fields.");
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    try {
      if (isCreate) {
        const createPayload = {
          accountName: formData.accountName.trim(),
          accountCode: formData.accountCode.trim().toUpperCase(),
          accountGroupId: formData.accountGroupId,
          accountCategory: formData.accountCategory,
          openingBalance: Number(formData.openingBalance) || 0,
          openingBalanceType: formData.openingBalanceType || "dr",
          status: formData.status || "active",
        };
        await onSubmitCreate?.(createPayload);
        uiToast.success(
          "Account Created",
          `Account "${createPayload.accountName}" created.`
        );
      } else if (isEdit && accountData?._id) {
        // Strictly match updateAccountSchema (accountCode & accountCategory are immutable)
        const updatePayload = {
          accountName: formData.accountName.trim(),
          accountGroupId: formData.accountGroupId,
          openingBalance: Number(formData.openingBalance) || 0,
          openingBalanceType: formData.openingBalanceType || "dr",
          status: formData.status || "active",
        };
        await onSubmitUpdate?.(accountData._id, updatePayload);
        uiToast.success(
          "Account Updated",
          `Changes saved for "${updatePayload.accountName}".`
        );
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const errMsg =
        typeof err === "string" ? err : err?.message || "Failed to save account.";
      setServerError(errMsg);
      uiToast.error("Save Failed", errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenStatement = () => {
    const accId = accountData?._id;
    if (!accId) return;
    const nat = derivedNature || accountData.accountNature || "ASSET";
    const grpId = resolveEntityId(formData.accountGroupId || accountData.accountGroupId) || "all";
    onClose?.();
    navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(nat, grpId, accId), {
      state: { account: accountData, group: selectedGroupObj },
    });
  };

  const title = isCreate
    ? "Create Ledger Account"
    : isEdit
      ? "Edit Ledger Account"
      : "Ledger Account Profile";

  const subtitle = isCreate
    ? "Add a general ledger account to your Chart of Accounts with automatic opening balance."
    : isEdit
      ? "Modify account name, group assignment, opening balance, or active standing."
      : "Review Chart of Accounts classification, group linkage, and live balance summary.";

  const hasLiveTurnover =
    accountData &&
    (accountData.debitTotal !== undefined ||
      accountData.creditTotal !== undefined ||
      accountData.balance !== undefined);
  const liveStanding = formatStandingType(
    accountData?.balanceType || formData.openingBalanceType || "dr"
  );
  const openingNum = Number(formData.openingBalance) || 0;

  return (
    <>
      {/* Header matching Employee & Salary Dialog proportions */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>{title}</UIModalTitle>
          {formData.accountCode && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {formData.accountCode.toUpperCase()}
            </span>
          )}
          <UIBadge
            size="xs"
            color={isCreate ? "info" : isEdit ? "warning" : "success"}
            variant="soft"
          >
            {isCreate ? "NEW ACCOUNT" : isEdit ? "EDITING" : "VERIFIED ACCOUNT"}
          </UIBadge>
          {isSystemAccount && (
            <UIBadge size="xs" color="neutral" variant="outline">
              <Lock className="size-3" />
              System Account
            </UIBadge>
          )}
        </div>
        <UIModalDescription>{subtitle}</UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {/* Live Account Preview Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                <NatureIcon className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-text truncate leading-snug">
                  {formData.accountName?.trim() || "New Ledger Account"}
                </div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                    {formData.accountCode?.trim().toUpperCase() || "CODE-AUTO"}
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
                  {derivedNature || "Pending"}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Category
                </div>
                <div className="font-medium text-text truncate mt-0.5">
                  {formData.accountCategory || "Select"}
                </div>
              </div>
              <div className="col-span-2 min-w-0">
                <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  Account Group
                </div>
                <div className="font-medium text-text truncate mt-0.5 inline-flex items-center gap-1 max-w-full">
                  <Folder className="size-3 shrink-0 text-text-muted" />
                  <span className="truncate">
                    {selectedGroupObj?.groupName || "Select Group"}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-text-muted">
                  {hasLiveTurnover && !isCreate ? "Live Standing" : "Opening Balance"}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-base font-bold font-mono tabular-nums text-text">
                    {formatCurrency(
                      hasLiveTurnover && !isCreate
                        ? Number(accountData.balance ?? 0)
                        : openingNum
                    )}
                  </span>
                  <UIBadge
                    size="xs"
                    variant="soft"
                    color={
                      (hasLiveTurnover && !isCreate
                        ? liveStanding
                        : formData.openingBalanceType.toUpperCase()) === "DR"
                        ? "info"
                        : "warning"
                    }
                  >
                    {hasLiveTurnover && !isCreate
                      ? liveStanding
                      : formData.openingBalanceType.toUpperCase()}
                  </UIBadge>
                </div>
              </div>
            </div>
          </div>

          {/* 2x2 Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">
                {hasLiveTurnover ? "Debit Total" : "Normal Rule"}
              </div>
              <div className="mt-1 text-xs sm:text-sm font-bold font-mono tabular-nums text-primary truncate">
                {hasLiveTurnover
                  ? formatCurrency(accountData.debitTotal ?? 0)
                  : natureMeta.normalLabel}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">
                {hasLiveTurnover ? "Credit Total" : "Control Mode"}
              </div>
              <div className="mt-1 text-xs sm:text-sm font-bold font-mono tabular-nums text-warning truncate">
                {hasLiveTurnover
                  ? formatCurrency(accountData.creditTotal ?? 0)
                  : isSystemAccount
                    ? "System"
                    : "Custom"}
              </div>
            </div>
          </div>

          {/* Quick Copy */}
          {(accountData?.accountCode || accountData?._id) && (
            <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                Quick Copy Details
              </div>
              <div className="flex flex-wrap gap-1.5">
                {accountData.accountCode && (
                  <button
                    type="button"
                    onClick={() => handleCopy(accountData.accountCode, "accCode")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                  >
                    {copiedKey === "accCode" ? (
                      <Check className="size-3 text-success" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <strong className="font-mono text-text">{accountData.accountCode}</strong>
                  </button>
                )}
                {accountData._id && (
                  <button
                    type="button"
                    onClick={() => handleCopy(accountData._id, "accId")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                  >
                    {copiedKey === "accId" ? (
                      <Check className="size-3 text-success" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <strong className="font-mono text-text">
                      ID: {String(accountData._id).slice(-6)}
                    </strong>
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Right Scrollable Detail / Form Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {serverError && (
            <div className="shrink-0">
              <UIAlert variant="error" onDismiss={() => setServerError(null)}>
                {serverError}
              </UIAlert>
            </div>
          )}

          {isView && accountData ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5 grid grid-cols-1 xl:grid-cols-2 gap-4 content-start">
              <UIKeyValueList
                title="Account Identity & Hierarchy"
                layout="bordered"
                size="sm"
                items={[
                  { label: "Account Name", value: accountData.accountName || "—" },
                  {
                    label: "Account Code",
                    value: accountData.accountCode || "—",
                    mono: true,
                    copyable: Boolean(accountData.accountCode),
                  },
                  {
                    label: "Account Group",
                    value: selectedGroupObj?.groupName
                      ? `${selectedGroupObj.groupName}${
                          selectedGroupObj.groupCode ? ` (${selectedGroupObj.groupCode})` : ""
                        }`
                      : "—",
                  },
                  { label: "Nature Classification", value: derivedNature || "—" },
                  { label: "Account Category", value: accountData.accountCategory || "—" },
                  {
                    label: "Status",
                    value: accountData.status === "inactive" ? "Inactive" : "Active",
                  },
                ]}
              />

              <UIKeyValueList
                title="Balance Baseline & Audit Trail"
                layout="bordered"
                size="sm"
                items={[
                  {
                    label: "Opening Balance",
                    value: `${formatCurrency(accountData.openingBalance || 0)} ${String(
                      accountData.openingBalanceType || "dr"
                    ).toUpperCase()}`,
                    mono: true,
                  },
                  {
                    label: "Control Type",
                    value: isSystemAccount
                      ? "System Seeded Account"
                      : "User Configured Account",
                  },
                  {
                    label: "Company",
                    value:
                      typeof accountData.companyId === "object"
                        ? accountData.companyId?.name || "—"
                        : "—",
                  },
                  { label: "Created By", value: formatActor(accountData.createdBy) },
                  {
                    label: "Created At (IST)",
                    value: accountData.createdAt
                      ? formatISTDateTime(accountData.createdAt)
                      : "—",
                    mono: true,
                  },
                  {
                    label: "Updated At (IST)",
                    value: accountData.updatedAt
                      ? formatISTDateTime(accountData.updatedAt)
                      : "—",
                    mono: true,
                  },
                ]}
              />

              {accountData.description && (
                <UIKeyValueList
                  title="Legacy Remarks"
                  layout="bordered"
                  size="sm"
                  className="xl:col-span-2"
                  items={[{ label: "Description", value: accountData.description }]}
                />
              )}
            </div>
          ) : (
            <form
              id="account-dialog-form"
              onSubmit={handleSubmit}
              className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4"
            >
              <div className="shrink-0">
                <UITabs
                  activeTab={activeTab}
                  onChange={setActiveTab}
                  size="sm"
                  tabs={[
                    {
                      id: "classification",
                      label: "1. Classification & Identity",
                      icon: <FolderTree className="size-3.5" />,
                    },
                    {
                      id: "balance",
                      label: "2. Opening Balance & Status",
                      icon: <Scale className="size-3.5" />,
                    },
                  ]}
                />
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">

              {activeTab === "classification" ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <FolderTree className="size-3.5" />
                      Group & Category Linkage
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="min-w-0">
                        <UISelect
                          label="Account Group *"
                          value={formData.accountGroupId}
                          onChange={(val) => handleFieldChange("accountGroupId", val)}
                          options={groupOptions}
                          placeholder="Select Account Group..."
                          isSearchable
                          error={formErrors.accountGroupId}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label={
                            isEdit
                              ? "Category Mapping (Locked on Edit)"
                              : "Category Mapping *"
                          }
                          value={formData.accountCategory}
                          onChange={(val) => handleFieldChange("accountCategory", val)}
                          options={categoryOptions}
                          placeholder="Select Ledger Category..."
                          isSearchable
                          disabled={isEdit}
                          error={formErrors.accountCategory}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <FileText className="size-3.5" />
                      Account Identity
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="sm:col-span-2 min-w-0">
                        <UIInput
                          label="Account Name *"
                          placeholder="e.g. HDFC Current Account, Cash in Register, Rent Expense"
                          value={formData.accountName}
                          onChange={(e) => handleFieldChange("accountName", e.target.value)}
                          error={formErrors.accountName}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label={isEdit ? "Account Code (Locked)" : "Account Code *"}
                          placeholder="e.g. 1010, BANK01"
                          value={formData.accountCode}
                          onChange={(e) =>
                            handleFieldChange("accountCode", e.target.value.toUpperCase())
                          }
                          disabled={isEdit}
                          error={formErrors.accountCode}
                          startIcon={<Hash className="size-3.5 text-text-muted" />}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Scale className="size-3.5" />
                    Opening Balance & Account Standing
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="min-w-0">
                      <UIInput
                        label="Opening Balance (₹)"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={formData.openingBalance}
                        onChange={(e) => handleFieldChange("openingBalance", e.target.value)}
                        error={formErrors.openingBalance}
                        prefix="₹"
                        inputClassName="font-mono text-right font-bold tabular-nums"
                      />
                    </div>

                    <div className="min-w-0">
                      <UISelect
                        label="Balance Type (Dr / Cr)"
                        value={formData.openingBalanceType}
                        onChange={(val) => handleFieldChange("openingBalanceType", val)}
                        options={BALANCE_TYPE_OPTIONS}
                      />
                    </div>

                    <div className="min-w-0">
                      <UISelect
                        label="Account Status"
                        value={formData.status}
                        onChange={(val) => handleFieldChange("status", val)}
                        options={STATUS_OPTIONS}
                      />
                    </div>
                  </div>
                  <p className="text-[11.5px] text-text-muted">
                    Setting a positive opening balance automatically posts an Opening Balance
                    journal voucher on account creation.
                  </p>
                </div>
              )}
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Footer matching Employee & Salary Dialog proportions */}
      <UIModalFooter className="shrink-0 justify-between">
        {isView && accountData ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<BookOpen className="size-3.5 text-primary" />}
                onClick={handleOpenStatement}
              >
                Open Ledger Statement
              </UIButton>
            </div>
            <div className="flex items-center gap-2">
              {canEdit && !isSystemAccount && onSwitchMode && (
                <UIButton
                  variant="outline"
                  size="sm"
                  startIcon={<Edit3 className="size-3.5" />}
                  onClick={() => onSwitchMode("edit")}
                >
                  Edit Account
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
              Classification:{" "}
              <strong className="text-text">{derivedNature || "Select Account Group"}</strong>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <UIButton variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </UIButton>
              <UIButton
                variant="primary"
                type="submit"
                form="account-dialog-form"
                isLoading={isSubmitting}
                startIcon={<CheckCircle2 className="size-4" />}
              >
                {isCreate ? "Create Account" : "Save Changes"}
              </UIButton>
            </div>
          </>
        )}
      </UIModalFooter>
    </>
  );
};

export function AccountDialog(props) {
  const { isOpen, onClose, mode = "create", accountData = null, defaultGroupId = "" } = props;
  const dialogKey = `${mode}-${accountData?._id || "new"}-${defaultGroupId || ""}`;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && <AccountDialogContent key={dialogKey} {...props} />}
    </UIModal>
  );
}

export default AccountDialog;
