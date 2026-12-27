import { useState, useEffect, useMemo } from "react";
import {
  User,
  Wallet,
  Building2,
  ShieldCheck,
  Link2,
  Unlink,
  Copy,
  Check,
  Edit3,
  Banknote,
  HandCoins,
  ExternalLink,
  Search,
  UserCheck,
  UserX,
  Phone,
  Mail,
  Landmark,
  FileSpreadsheet,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UITabs,
  UIKeyValueList,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { apiClient, ENDPOINTS } from "@/services";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EMPLOYEE_FORM_DESIGNATION_OPTIONS,
  EMPLOYEE_FORM_EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYEE_FORM_STATUS_OPTIONS,
  EMPLOYEE_GENDER_OPTIONS,
  SALARY_CYCLE_OPTIONS,
  SALARY_PAYMENT_PREFERENCE_OPTIONS,
  EMPLOYEE_STATUS_BADGE_MAP,
  getDesignationLabel,
  getEmploymentTypeLabel,
  getSalaryCycleShort,
  getEmployeeInitials,
  getEmployeeBalanceMeta,
  extractEntityId,
  resolveEmployeeFormBranchId,
  resolveDisplayedBranchName,
} from "../constants/employee.constant";

const EMPTY_FORM = {
  branchId: "",
  workspaceMemberId: "",
  userId: "",
  hasErpAccess: false,
  fullName: "",
  gender: "male",
  dateOfBirth: "",
  phone: "",
  alternatePhone: "",
  email: "",
  designation: "helper",
  employmentType: "full_time",
  panNumber: "",
  aadhaarLast4: "",
  salaryCycle: "MONTHLY",
  baseSalary: "",
  defaultPaymentPreference: "CASH",
  openingBalance: "",
  openingBalanceType: "dr",
  upiId: "",
  accountHolderName: "",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  branchName: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  notes: "",
  status: "active",
};

const toDateInput = (value) => {
  if (!value) return "";
  try {
    return new Date(value).toISOString().slice(0, 10);
  } catch {
    return "";
  }
};

const buildFormFromEmployee = (emp, defaultBranchId = "") => {
  if (!emp) {
    return {
      ...EMPTY_FORM,
      branchId: defaultBranchId || "",
    };
  }
  const branchObjId = emp.branchId?._id || emp.branchId || emp.branch?._id || defaultBranchId || "";
  const bank = emp.salaryConfig?.bankDetails || {};
  const normalizedStatus = emp.status === "inactive" || emp.status === "resigned" ? "inactive" : "active";

  return {
    branchId: String(branchObjId || ""),
    workspaceMemberId: emp.workspaceMemberId?._id || emp.workspaceMemberId || "",
    userId: emp.userId?._id || emp.userId || "",
    hasErpAccess: Boolean(emp.hasErpAccess || emp.userId),
    fullName: emp.fullName || "",
    gender: emp.gender || "",
    dateOfBirth: toDateInput(emp.dateOfBirth),
    phone: emp.phone || "",
    alternatePhone: emp.alternatePhone || "",
    email: emp.email || "",
    designation: emp.designation || "helper",
    employmentType: emp.employmentType || "full_time",
    panNumber: emp.panNumber || "",
    aadhaarLast4: emp.aadhaarLast4 || "",
    salaryCycle: emp.salaryConfig?.salaryCycle || "MONTHLY",
    baseSalary:
      emp.salaryConfig?.baseSalary !== undefined && emp.salaryConfig?.baseSalary !== null
        ? String(emp.salaryConfig.baseSalary)
        : "",
    defaultPaymentPreference: emp.salaryConfig?.defaultPaymentPreference || "CASH",
    openingBalance:
      emp.openingBalance !== undefined && emp.openingBalance !== null && Number(emp.openingBalance) > 0
        ? String(emp.openingBalance)
        : "",
    openingBalanceType: emp.openingBalanceType || "dr",
    upiId: emp.salaryConfig?.upiId || "",
    accountHolderName: bank.accountHolderName || "",
    bankName: bank.bankName || "",
    accountNumber: bank.accountNumber || "",
    ifscCode: bank.ifscCode || "",
    branchName: bank.branchName || "",
    addressLine1: emp.address?.addressLine1 || "",
    addressLine2: emp.address?.addressLine2 || "",
    city: emp.address?.city || "",
    state: emp.address?.state || "",
    pincode: emp.address?.pincode || "",
    notes: emp.notes || "",
    status: normalizedStatus,
  };
};

const EmployeeCardPreview = ({
  form,
  branchName,
  existingCode,
  canSelectBranch = false,
  branchOptions = [],
  onBranchChange,
}) => {
  const statusMeta = EMPLOYEE_STATUS_BADGE_MAP[form.status] || EMPLOYEE_STATUS_BADGE_MAP.active;
  const baseAmt = Number(form.baseSalary) || 0;
  const isLinked = Boolean(form.hasErpAccess || form.workspaceMemberId);

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast font-bold text-base tracking-wide shadow-2xs">
          {getEmployeeInitials(form.fullName)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-text truncate leading-snug">
            {form.fullName?.trim() || "New Store Employee"}
          </div>
          <div className="mt-1 flex items-center gap-1.5 flex-nowrap overflow-hidden">
            <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
              {existingCode || "EMP-AUTO"}
            </span>
            <UIBadge variant="dot" size="xs" color={statusMeta.variant} className="shrink-0">
              {statusMeta.label}
            </UIBadge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Role</div>
          <div className="font-semibold text-text truncate mt-0.5">
            {getDesignationLabel(form.designation)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Type</div>
          <div className="font-medium text-text truncate mt-0.5">
            {getEmploymentTypeLabel(form.employmentType)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Branch</div>
          {canSelectBranch ? (
            <select
              value={form.branchId || ""}
              onChange={(e) => onBranchChange?.(e.target.value)}
              className="mt-0.5 w-full rounded-md border border-border bg-surface-alt px-1.5 py-0.5 text-[11.5px] font-medium text-text focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {branchOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
              <Building2 className="size-3 shrink-0 text-text-muted" />
              <span className="truncate">{branchName || "Select Branch"}</span>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">ERP Login</div>
          <div className="mt-0.5">
            <UIBadge size="xs" color={isLinked ? "info" : "neutral"} variant={isLinked ? "soft" : "outline"}>
              {isLinked ? "ERP Linked" : "Payroll Only"}
            </UIBadge>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-text-muted">Configured Rate</span>
        <span className="text-base font-bold font-mono tabular-nums text-text shrink-0">
          {formatCurrency(baseAmt)}
          <span className="text-[11px] font-normal text-text-muted ml-1">
            {getSalaryCycleShort(form.salaryCycle)}
          </span>
        </span>
      </div>
    </div>
  );
};

export const EmployeeDialog = ({
  isOpen,
  onClose,
  mode = "create",
  employee = null,
  branches = [],
  activeBranch = null,
  isBusinessLevel = false,
  linkableUsers = [],
  isLinkableUsersLoading = false,
  isMutating = false,
  canEdit = false,
  canPaySalary = false,
  onLoadLinkableUsers,
  onSubmit,
  onSwitchMode,
  onPaySalary,
  onViewLedger,
  onOpenVoucher,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";
  const isCreate = mode === "create";

  const defaultBranchId = useMemo(
    () =>
      resolveEmployeeFormBranchId({
        mode,
        employee: isCreate ? null : employee,
        isBusinessLevel,
        activeBranch,
        branches,
      }),
    [mode, isCreate, employee, isBusinessLevel, activeBranch, branches]
  );
  const [form, setForm] = useState(() => buildFormFromEmployee(employee, defaultBranchId));
  const [errors, setErrors] = useState({});
  const [activeViewTab, setActiveViewTab] = useState("overview");
  const [formTab, setFormTab] = useState("basic"); // "basic" | "extra" | "bank"
  const [erpSearch, setErpSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [salaryHistory, setSalaryHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Derive active branch cleanly in render so Create mode never keeps a stale branch from old company/store context
  const effectiveBranchId = useMemo(() => {
    if (isCreate) {
      if (!isBusinessLevel) {
        return defaultBranchId;
      }
      const currentId = extractEntityId(form.branchId);
      const isValidInCompany =
        Boolean(currentId) &&
        (branches.length === 0 ||
          branches.some((b) => extractEntityId(b) === currentId));
      return isValidInCompany ? currentId : defaultBranchId;
    }
    return extractEntityId(form.branchId) || defaultBranchId;
  }, [isCreate, isBusinessLevel, defaultBranchId, form.branchId, branches]);

  const effectiveForm = useMemo(
    () =>
      effectiveBranchId === form.branchId
        ? form
        : { ...form, branchId: effectiveBranchId },
    [form, effectiveBranchId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setForm(buildFormFromEmployee(isCreate ? null : employee, ""));
    setErrors({});
    setActiveViewTab("overview");
    setFormTab("basic");
    setErpSearch("");
  }, [isOpen, mode, employee, isCreate]);

  useEffect(() => {
    if (!isOpen || isView) return;
    const timer = setTimeout(() => {
      onLoadLinkableUsers?.({
        branchId: effectiveBranchId || undefined,
        search: erpSearch || undefined,
        excludeEmployeeId: isEdit ? employee?._id : undefined,
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [isOpen, isView, effectiveBranchId, erpSearch, isEdit, employee?._id, onLoadLinkableUsers]);

  useEffect(() => {
    if (!isOpen || !isView || !employee?._id) return;
    let cancelled = false;
    const loadHistory = async () => {
      setHistoryLoading(true);
      try {
        const res = await apiClient.get(ENDPOINTS.SALARY?.LIST || "/finance/salaries", {
          params: { employeeId: employee._id, page: 1, limit: 20 },
        });
        const rows = res.data?.data?.salaries || res.data?.data?.expenses || [];
        if (!cancelled) setSalaryHistory(Array.isArray(rows) ? rows : []);
      } catch {
        if (!cancelled) setSalaryHistory([]);
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    };
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isView, employee?._id]);

  const branchOptions = useMemo(
    () =>
      (branches || []).map((b) => ({
        value: String(b._id || b.id),
        label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
      })),
    [branches]
  );

  const selectedBranchName = useMemo(
    () =>
      resolveDisplayedBranchName({
        isCreate,
        formBranchId: effectiveBranchId,
        branches,
        employee,
        activeBranch,
      }),
    [isCreate, effectiveBranchId, branches, employee, activeBranch]
  );

  const handleField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handlePickErpUser = (member) => {
    setForm((prev) => ({
      ...prev,
      workspaceMemberId: String(member.workspaceMemberId),
      userId: String(member.userId),
      hasErpAccess: true,
      fullName: prev.fullName?.trim() ? prev.fullName : member.fullName || "",
      phone: prev.phone?.trim() ? prev.phone : member.phone || "",
      email: prev.email?.trim() ? prev.email : member.email || "",
      designation:
        prev.designation === "helper" && member.suggestedDesignation
          ? member.suggestedDesignation
          : prev.designation,
    }));
    uiToast.success(`Linked ERP user ${member.fullName}`);
  };

  const handleUnlinkErpUser = () => {
    setForm((prev) => ({
      ...prev,
      workspaceMemberId: "",
      userId: "",
      hasErpAccess: false,
    }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName || form.fullName.trim().length < 2) {
      nextErrors.fullName = "Employee full name is required (min 2 chars)";
    }
    if (!effectiveBranchId) {
      nextErrors.branchId = "Please assign a store branch for this employee";
    }
    if (form.phone && !/^[6-9][0-9]{9}$/.test(form.phone.trim())) {
      nextErrors.phone = "Enter valid 10-digit Indian mobile number";
    }
    if (form.alternatePhone && !/^[6-9][0-9]{9}$/.test(form.alternatePhone.trim())) {
      nextErrors.alternatePhone = "Enter valid 10-digit Indian mobile number";
    }
    if (
      form.panNumber &&
      !form.panNumber.includes("••••") &&
      !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(form.panNumber.trim().toUpperCase())
    ) {
      nextErrors.panNumber = "Invalid PAN format (e.g. ABCDE1234F)";
    }
    if (form.aadhaarLast4 && !/^[0-9]{4}$/.test(form.aadhaarLast4.trim())) {
      nextErrors.aadhaarLast4 = "Enter strictly last 4 numeric digits only";
    }
    if (
      form.ifscCode &&
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifscCode.trim().toUpperCase())
    ) {
      nextErrors.ifscCode = "Invalid IFSC format (e.g. HDFC0001234)";
    }
    if (Number(form.baseSalary) < 0) {
      nextErrors.baseSalary = "Base salary cannot be negative";
    }
    if (isCreate && Number(form.openingBalance) < 0) {
      nextErrors.openingBalance = "Opening balance cannot be negative";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const basicKeys = ["fullName", "branchId", "phone", "alternatePhone"];
      const extraKeys = ["panNumber", "aadhaarLast4"];
      if (basicKeys.some((k) => Boolean(nextErrors[k]))) {
        setFormTab("basic");
      } else if (extraKeys.some((k) => Boolean(nextErrors[k]))) {
        setFormTab("extra");
      } else {
        setFormTab("bank");
      }
      return false;
    }
    return true;
  };

  const handleFormSubmit = async (e) => {
    e?.preventDefault();
    if (!validate()) {
      uiToast.error("Please fix the highlighted employee fields");
      return;
    }

    const payload = {
      branchId: effectiveBranchId,
      workspaceMemberId: form.workspaceMemberId || null,
      userId: form.userId || null,
      hasErpAccess: Boolean(form.workspaceMemberId || form.userId),
      fullName: form.fullName.trim(),
      gender: form.gender || null,
      dateOfBirth: form.dateOfBirth || null,
      phone: form.phone.trim() || null,
      alternatePhone: form.alternatePhone.trim() || null,
      email: form.email.trim().toLowerCase() || null,
      designation: form.designation || "helper",
      employmentType: form.employmentType || "full_time",
      panNumber: form.panNumber.trim().toUpperCase() || null,
      aadhaarLast4: form.aadhaarLast4.trim() || null,
      ...(isCreate
        ? {
            openingBalance: Number(form.openingBalance) || 0,
            openingBalanceType: form.openingBalanceType || "dr",
          }
        : {}),
      salaryConfig: {
        salaryCycle: form.salaryCycle || "MONTHLY",
        baseSalary: Number(form.baseSalary) || 0,
        defaultPaymentPreference: form.defaultPaymentPreference || "CASH",
        upiId: form.upiId.trim(),
        bankDetails: {
          accountHolderName: form.accountHolderName.trim(),
          bankName: form.bankName.trim(),
          accountNumber: form.accountNumber.trim(),
          ifscCode: form.ifscCode.trim().toUpperCase(),
          branchName: form.branchName.trim(),
        },
      },
      address: {
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
      },
      notes: form.notes.trim(),
      status: form.status || "active",
    };

    await onSubmit?.(payload, employee);
  };

  const handleCopy = (label, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const modalTitle = isView
    ? "Employee Profile, Bank Details & History"
    : isEdit
      ? "Update Employee Profile"
      : isBusinessLevel
        ? "Add Company Employee"
        : "Add Branch Employee";

  const modalDescription = isView
    ? "Review staff identity, KYC, bank payout account, optional ERP login, and salary history."
    : isEdit
      ? "Update staff identity, role, KYC, base salary, and bank payout details."
      : "Create payroll-only store workers (helpers, delivery riders, cleaners) or link existing ERP accounts.";

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>{modalTitle}</UIModalTitle>
          <UIBadge
            size="xs"
            color={isCreate ? "info" : isEdit ? "warning" : "success"}
            variant="soft"
          >
            {isCreate ? "NEW EMPLOYEE" : isEdit ? "EDITING" : "VERIFIED PROFILE"}
          </UIBadge>
        </div>
        <UIModalDescription>{modalDescription}</UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Landscape Column (Locked Summary / ERP Link Panel) */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <EmployeeCardPreview
            form={effectiveForm}
            branchName={selectedBranchName}
            existingCode={employee?.employeeCode}
            canSelectBranch={isBusinessLevel && isCreate && branchOptions.length > 1}
            branchOptions={branchOptions}
            onBranchChange={(val) => handleField("branchId", val)}
          />

          {isView && employee ? (() => {
            const viewBal = getEmployeeBalanceMeta(employee);
            return (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Account Balance</div>
                  <div
                    className={cn(
                      "mt-1 text-sm font-bold font-mono tabular-nums",
                      viewBal.balanceType === "cr"
                        ? "text-error"
                        : viewBal.balanceType === "dr"
                          ? "text-warning"
                          : "text-success"
                    )}
                  >
                    {viewBal.balanceType === "settled"
                      ? "₹0.00 Clear"
                      : `${formatCurrency(viewBal.outstandingAmount)} ${viewBal.shortTag}`}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Earned / Paid</div>
                  <div className="mt-1 text-[11px] font-mono font-semibold tabular-nums text-text">
                    Cr: {formatCurrency(viewBal.totalCredit)}
                  </div>
                  <div className="text-[11px] font-mono text-text-muted tabular-nums">
                    Dr: {formatCurrency(viewBal.totalDebit)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Paid YTD</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                    {formatCurrency(employee.salaryStats?.totalPaidYtd || 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Last Paid Month</div>
                  <div className="mt-1 text-xs font-semibold text-text truncate">
                    {employee.lastSalaryPeriodMonth ||
                      (employee.lastSalaryPaidAt
                        ? formatISTDate(employee.lastSalaryPaidAt)
                        : "Not paid yet")}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy Details
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {employee.employeeCode && (
                    <button
                      type="button"
                      onClick={() => handleCopy("code", employee.employeeCode)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "code" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{employee.employeeCode}</strong>
                    </button>
                  )}
                  {employee.phone && (
                    <button
                      type="button"
                      onClick={() => handleCopy("phone", employee.phone)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      <Phone className="size-3" />
                      <strong className="text-text">{employee.phone}</strong>
                    </button>
                  )}
                  {employee.email && (
                    <button
                      type="button"
                      onClick={() => handleCopy("email", employee.email)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer max-w-full"
                    >
                      <Mail className="size-3 shrink-0" />
                      <strong className="text-text truncate">{employee.email}</strong>
                    </button>
                  )}
                </div>
              </div>
            </div>
            );
          })() : (
            <div className="rounded-2xl border border-border bg-surface p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-alt border border-border text-text">
                    {form.workspaceMemberId ? (
                      <UserCheck className="size-3.5 text-success" />
                    ) : (
                      <UserX className="size-3.5 text-text-muted" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-text">
                      {form.workspaceMemberId ? "ERP Login Linked" : "Link ERP User (Optional)"}
                    </div>
                    <div className="text-[10.5px] text-text-muted leading-snug">
                      Leave blank for non-ERP workers (helpers, cleaners, loaders, riders).
                    </div>
                  </div>
                </div>
                {form.workspaceMemberId && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleUnlinkErpUser}
                    startIcon={<Unlink className="size-3" />}
                  >
                    Unlink
                  </UIButton>
                )}
              </div>

              <UIInput
                type="text"
                size="sm"
                value={erpSearch}
                onChange={(e) => setErpSearch(e.target.value)}
                placeholder="Search branch ERP accounts..."
                startIcon={<Search className="size-3.5 text-text-muted" />}
              />

              <div className="h-36 overflow-y-auto divide-y divide-border rounded-xl border border-border bg-surface-alt/40">
                {isLinkableUsersLoading ? (
                  <div className="h-full flex items-center justify-center text-xs text-text-muted px-3 text-center">
                    Loading available ERP logins...
                  </div>
                ) : linkableUsers.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[11px] text-text-muted px-3 text-center">
                    {form.workspaceMemberId
                      ? "Current ERP user linked. Unlink above to reassign."
                      : "No unlinked active ERP accounts for this branch."}
                  </div>
                ) : (
                  linkableUsers.map((candidate) => (
                    <button
                      key={candidate.workspaceMemberId}
                      type="button"
                      onClick={() => handlePickErpUser(candidate)}
                      className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-text truncate">{candidate.fullName}</div>
                        <div className="text-[10.5px] text-text-muted truncate">
                          {candidate.roleName} · {candidate.phone || candidate.email || "ERP User"}
                        </div>
                      </div>
                      <UIBadge size="xs" color="info" className="shrink-0">
                        <Link2 className="size-2.5 mr-1" />
                        Link
                      </UIBadge>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Right Landscape Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {isView && employee ? (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              <div className="shrink-0">
                <UITabs
                  activeTab={activeViewTab}
                  onChange={setActiveViewTab}
                  size="sm"
                  tabs={[
                    { id: "overview", label: "Profile, Bank & KYC", icon: <User className="size-3.5" /> },
                    {
                      id: "history",
                      label: "Salary & Advance History",
                      icon: <Banknote className="size-3.5" />,
                      badge: salaryHistory.length || undefined,
                    },
                  ]}
                />
              </div>

              {activeViewTab === "overview" ? (
                <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <UIKeyValueList
                    title="Staff Role & Personal Info"
                    layout="bordered"
                    size="sm"
                    items={[
                      { label: "Assigned Branch", value: selectedBranchName || "—" },
                      { label: "Designation", value: getDesignationLabel(employee.designation) },
                      {
                        label: "Employment Type",
                        value: getEmploymentTypeLabel(employee.employmentType),
                      },
                      {
                        label: "Mobile / Alternate",
                        value:
                          [employee.phone, employee.alternatePhone].filter(Boolean).join(" / ") ||
                          "—",
                      },
                      { label: "Email", value: employee.email || "—" },
                      {
                        label: "Gender / DOB",
                        value:
                          [
                            employee.gender
                              ? employee.gender.charAt(0).toUpperCase() + employee.gender.slice(1)
                              : "",
                            employee.dateOfBirth ? formatISTDate(employee.dateOfBirth) : "",
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—",
                      },
                      {
                        label: "ERP Login Link",
                        value: employee.hasErpAccess
                          ? `Linked (${employee.userId?.email || employee.userId?.fullName || "ERP User"})`
                          : "Payroll Only (No ERP Login)",
                      },
                    ]}
                  />

                  <UIKeyValueList
                    title="Employee Bank Account & KYC"
                    layout="bordered"
                    size="sm"
                    items={[
                      {
                        label: "Preferred Payout",
                        value: employee.salaryConfig?.defaultPaymentPreference || "CASH",
                      },
                      { label: "UPI ID", value: employee.salaryConfig?.upiId || "—" },
                      {
                        label: "Account Holder",
                        value: employee.salaryConfig?.bankDetails?.accountHolderName || "—",
                      },
                      {
                        label: "Bank & Branch",
                        value:
                          [
                            employee.salaryConfig?.bankDetails?.bankName,
                            employee.salaryConfig?.bankDetails?.branchName,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—",
                      },
                      {
                        label: "Account Number",
                        value: employee.salaryConfig?.bankDetails?.accountNumber || "—",
                        mono: true,
                      },
                      {
                        label: "IFSC Code",
                        value: employee.salaryConfig?.bankDetails?.ifscCode || "—",
                        mono: true,
                      },
                      {
                        label: "PAN / Aadhaar Last 4",
                        value:
                          `${employee.panNumber || "—"} · ${
                            employee.aadhaarLast4 ? `XXXX-${employee.aadhaarLast4}` : "—"
                          }`,
                        mono: true,
                      },
                    ]}
                  />

                  <UIKeyValueList
                    title="Address & Notes"
                    layout="bordered"
                    size="sm"
                    className="xl:col-span-2"
                    items={[
                      {
                        label: "Residential Address",
                        value:
                          [
                            employee.address?.addressLine1,
                            employee.address?.addressLine2,
                            employee.address?.city,
                            employee.address?.state,
                            employee.address?.pincode,
                          ]
                            .filter(Boolean)
                            .join(", ") || "—",
                      },
                      { label: "Notes", value: employee.notes || "—" },
                    ]}
                  />
                  </div>
                </div>
              ) : (
                <UIScrollableTableCard
                  className="flex-1 min-h-0"
                  header={
                    <>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Banknote className="size-3.5 text-primary" />
                        <span>Salary & Advance Vouchers</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-text">
                        {salaryHistory.length} voucher(s)
                      </span>
                    </>
                  }
                >
                  <UITableHeader sticky>
                    <UITableRow hoverable={false} className="border-b-0">
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Voucher #
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Type & Period
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Date (IST)
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Adv. Adj
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Paid
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Total
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Status
                      </UITableHead>
                      {onOpenVoucher && (
                        <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                          Open
                        </UITableHead>
                      )}
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {historyLoading ? (
                      <UITableLoading colSpan={onOpenVoucher ? 8 : 7} rows={5} />
                    ) : salaryHistory.length === 0 ? (
                      <UITableEmpty
                        colSpan={onOpenVoucher ? 8 : 7}
                        icon={<Banknote className="size-8 text-text-muted/60" />}
                        title="No salary or advance vouchers recorded yet"
                        description="Record salary or issue an advance to inspect full Cash / Bank / Split history."
                      />
                    ) : (
                      salaryHistory.map((item) => {
                        const advRecovered = Number(item.salaryMeta?.advanceRecoveredAmount || 0);
                        return (
                          <UITableRow key={item._id}>
                            <UITableCell mono className="py-2.5 px-4 text-xs font-semibold text-text whitespace-nowrap">
                              {item.expenseNumber}
                            </UITableCell>
                            <UITableCell className="py-2.5 px-4 text-xs whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <UIBadge size="xs" color="neutral" variant="outline">
                                  {item.salaryMeta?.paymentNature || "SALARY"}
                                </UIBadge>
                                {item.salaryMeta?.payPeriodMonth && (
                                  <span className="text-text-muted font-mono text-[11px]">
                                    {item.salaryMeta.payPeriodMonth}
                                  </span>
                                )}
                              </div>
                            </UITableCell>
                            <UITableCell mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                              {formatISTDate(item.expenseDate)}
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                              {advRecovered > 0 ? formatCurrency(advRecovered) : "—"}
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text whitespace-nowrap">
                              {formatCurrency(item.paidAmount || 0)}
                            </UITableCell>
                            <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text whitespace-nowrap">
                              {formatCurrency(item.totalAmount || 0)}
                            </UITableCell>
                            <UITableCell className="py-2.5 px-4 text-xs whitespace-nowrap">
                              <UIBadge
                                size="xs"
                                color={
                                  item.status === "CANCELLED"
                                    ? "error"
                                    : item.paymentStatus === "PAID"
                                      ? "success"
                                      : "warning"
                                }
                              >
                                {item.status === "CANCELLED" ? "Cancelled" : item.paymentStatus}
                              </UIBadge>
                            </UITableCell>
                            {onOpenVoucher && (
                              <UITableCell align="right" className="py-2.5 px-4 text-xs whitespace-nowrap">
                                <UIButton
                                  size="xs"
                                  variant="ghost"
                                  onClick={() => onOpenVoucher(item)}
                                  startIcon={<ExternalLink className="size-3" />}
                                >
                                  Open
                                </UIButton>
                              </UITableCell>
                            )}
                          </UITableRow>
                        );
                      })
                    )}
                  </UITableBody>
                </UIScrollableTableCard>
              )}
            </div>
          ) : (
            <form
              id="employee-dialog-form"
              onSubmit={handleFormSubmit}
              className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4"
            >
              <div className="shrink-0">
                <UITabs
                  activeTab={formTab}
                  onChange={setFormTab}
                  size="sm"
                  tabs={[
                    {
                      id: "basic",
                      label: "1. Basic Details",
                      icon: <User className="size-3.5" />,
                    },
                    {
                      id: "extra",
                      label: "2. Address & KYC",
                      icon: <ShieldCheck className="size-3.5" />,
                    },
                    {
                      id: "bank",
                      label: "3. Salary & Bank Account",
                      icon: <Landmark className="size-3.5" />,
                    },
                  ]}
                />
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">

              {formTab === "basic" ? (
                <div className="space-y-4">
                  {/* Minimum Staff Role & Assignment */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <User className="size-3.5" />
                      Staff Role & Assignment
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <div className="min-w-0">
                        <UIInput
                          label="Full Name *"
                          value={form.fullName}
                          onChange={(e) => handleField("fullName", e.target.value)}
                          placeholder="e.g. Ramesh Kumar"
                          error={errors.fullName}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label="Designation (Role)"
                          value={form.designation}
                          onChange={(val) => handleField("designation", val)}
                          options={EMPLOYEE_FORM_DESIGNATION_OPTIONS}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label="Employment Type"
                          value={form.employmentType}
                          onChange={(val) => handleField("employmentType", val)}
                          options={EMPLOYEE_FORM_EMPLOYMENT_TYPE_OPTIONS}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label="Gender"
                          value={form.gender}
                          onChange={(val) => handleField("gender", val)}
                          options={EMPLOYEE_GENDER_OPTIONS}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label="Status"
                          value={form.status}
                          onChange={(val) => handleField("status", val)}
                          options={EMPLOYEE_FORM_STATUS_OPTIONS}
                        />
                      </div>

                      {isBusinessLevel && branchOptions.length > 0 && (
                        <div className="min-w-0">
                          <UISelect
                            label="Assigned Branch *"
                            value={effectiveForm.branchId || ""}
                            onChange={(val) => handleField("branchId", val)}
                            options={branchOptions}
                            placeholder="Select branch"
                            isSearchable={branchOptions.length > 4}
                            error={errors.branchId}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Primary Contact & Personal Details */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Phone className="size-3.5" />
                      Primary Contact & Personal Details
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="min-w-0">
                        <UIInput
                          label="Mobile Number"
                          value={form.phone}
                          onChange={(e) => handleField("phone", e.target.value)}
                          placeholder="10-digit mobile"
                          error={errors.phone}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Alternate Mobile"
                          value={form.alternatePhone}
                          onChange={(e) => handleField("alternatePhone", e.target.value)}
                          placeholder="Optional 2nd number"
                          error={errors.alternatePhone}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Email (Optional)"
                          type="email"
                          value={form.email}
                          onChange={(e) => handleField("email", e.target.value)}
                          placeholder="staff@email.com (optional)"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Notes (Optional)"
                          value={form.notes}
                          onChange={(e) => handleField("notes", e.target.value)}
                          placeholder="Any staff notes..."
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : formTab === "extra" ? (
                <div className="space-y-4">
                  {/* Box 1: Residential Address */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Building2 className="size-3.5" />
                      Residential Address
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <div className="sm:col-span-2 min-w-0">
                        <UIInput
                          label="Address Line 1"
                          value={form.addressLine1}
                          onChange={(e) => handleField("addressLine1", e.target.value)}
                          placeholder="House / street / mohalla"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Address Line 2 / Landmark"
                          value={form.addressLine2}
                          onChange={(e) => handleField("addressLine2", e.target.value)}
                          placeholder="Area / landmark"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="City"
                          value={form.city}
                          onChange={(e) => handleField("city", e.target.value)}
                          placeholder="City / town"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="State"
                          value={form.state}
                          onChange={(e) => handleField("state", e.target.value)}
                          placeholder="State"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Pincode"
                          value={form.pincode}
                          onChange={(e) => handleField("pincode", e.target.value)}
                          placeholder="6-digit pincode"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Box 2: KYC & Date of Birth */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <ShieldCheck className="size-3.5" />
                      KYC Details
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <div className="min-w-0">
                        <UIInput
                          label="PAN Card Number"
                          value={form.panNumber}
                          onChange={(e) => handleField("panNumber", e.target.value.toUpperCase())}
                          placeholder="ABCDE1234F"
                          error={errors.panNumber}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Aadhaar Card (Last 4 Digits)"
                          maxLength={4}
                          value={form.aadhaarLast4}
                          onChange={(e) =>
                            handleField("aadhaarLast4", e.target.value.replace(/\D/g, "").slice(0, 4))
                          }
                          placeholder="4 digits e.g. 4821"
                          error={errors.aadhaarLast4}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Date of Birth"
                          type="date"
                          value={form.dateOfBirth}
                          onChange={(e) => handleField("dateOfBirth", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Pay Rate */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Wallet className="size-3.5" />
                      Salary Rate & Payment Preference
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className="min-w-0">
                        <UISelect
                          label="Salary Cycle"
                          value={form.salaryCycle}
                          onChange={(val) => handleField("salaryCycle", val)}
                          options={SALARY_CYCLE_OPTIONS}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Base Salary / Rate (₹)"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.baseSalary}
                          onChange={(e) => handleField("baseSalary", e.target.value)}
                          placeholder="e.g. 15000"
                          error={errors.baseSalary}
                        />
                      </div>

                      <div className="min-w-0">
                        <UISelect
                          label="Preferred Payment Mode"
                          value={form.defaultPaymentPreference}
                          onChange={(val) => handleField("defaultPaymentPreference", val)}
                          options={SALARY_PAYMENT_PREFERENCE_OPTIONS}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Employee UPI ID"
                          value={form.upiId}
                          onChange={(e) => handleField("upiId", e.target.value)}
                          placeholder="e.g. ramesh@okicici"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Prior Advance Opening Balance (Create Only) */}
                  {isCreate && (
                    <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Wallet className="size-3.5" />
                        Prior Advance Balance (Optional)
                      </div>
                      <div className="max-w-sm">
                        <UIInput
                          label="Prior Advance Taken Before Software (₹)"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.openingBalance}
                          onChange={(e) => handleField("openingBalance", e.target.value)}
                          placeholder="0.00"
                          error={errors.openingBalance}
                          helperText="Leave 0 if starting fresh. Enter only if employee already owes an advance."
                        />
                      </div>
                    </div>
                  )}

                  {/* Employee Bank Details */}
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Landmark className="size-3.5" />
                      Employee Bank Account Details (For Bank / Split Salary Transfers)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <div className="min-w-0">
                        <UIInput
                          label="Account Holder Name"
                          value={form.accountHolderName}
                          onChange={(e) => handleField("accountHolderName", e.target.value)}
                          placeholder="Name as per bank passbook"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Bank Name"
                          value={form.bankName}
                          onChange={(e) => handleField("bankName", e.target.value)}
                          placeholder="e.g. State Bank of India / HDFC"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Account Number"
                          value={form.accountNumber}
                          onChange={(e) => handleField("accountNumber", e.target.value)}
                          placeholder="Employee bank account number"
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="IFSC Code"
                          value={form.ifscCode}
                          onChange={(e) => handleField("ifscCode", e.target.value.toUpperCase())}
                          placeholder="e.g. SBIN0001234"
                          error={errors.ifscCode}
                        />
                      </div>

                      <div className="min-w-0">
                        <UIInput
                          label="Bank Branch Name"
                          value={form.branchName}
                          onChange={(e) => handleField("branchName", e.target.value)}
                          placeholder="e.g. Pune Main Branch"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
              </div>
            </form>
          )}
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        {isView ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {employee && (
                <UIButton
                  variant="outline"
                  size="sm"
                  startIcon={<FileSpreadsheet className="size-3.5 text-primary" />}
                  onClick={() => onViewLedger?.(employee)}
                >
                  Account Ledger
                </UIButton>
              )}
              {canPaySalary && employee && (
                <>
                  <UIButton
                    variant="primary"
                    size="sm"
                    startIcon={<Banknote className="size-3.5" />}
                    onClick={() => onPaySalary?.(employee, "SALARY")}
                  >
                    Record Salary
                  </UIButton>
                  <UIButton
                    variant="outline"
                    size="sm"
                    startIcon={<HandCoins className="size-3.5" />}
                    onClick={() => onPaySalary?.(employee, "ADVANCE")}
                  >
                    Issue Advance
                  </UIButton>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {canEdit && (
                <UIButton
                  variant="outline"
                  size="sm"
                  startIcon={<Edit3 className="size-3.5" />}
                  onClick={() => onSwitchMode?.("edit")}
                >
                  Edit Profile
                </UIButton>
              )}
              <UIButton variant="ghost" size="sm" onClick={onClose}>
                Close
              </UIButton>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs text-text-muted hidden sm:block">
              * Required: Full Name & Assigned Branch. Add bank details & KYC for direct bank payouts.
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <UIButton variant="outline" onClick={onClose} disabled={isMutating}>
                Cancel
              </UIButton>
              <UIButton
                type="submit"
                form="employee-dialog-form"
                variant="primary"
                loading={isMutating}
                disabled={isMutating}
              >
                {isEdit ? "Save Changes" : "Create Employee"}
              </UIButton>
            </div>
          </>
        )}
      </UIModalFooter>
    </UIModal>
  );
};

export default EmployeeDialog;
