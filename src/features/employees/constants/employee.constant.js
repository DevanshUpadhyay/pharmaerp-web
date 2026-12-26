export const EMPLOYEE_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
};

export const EMPLOYEE_STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const EMPLOYEE_FORM_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "all", label: "All Employment Types" },
  { value: "full_time", label: "Full Time" },
  { value: "part_time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "daily_wage", label: "Daily Wage" },
];

export const EMPLOYEE_FORM_EMPLOYMENT_TYPE_OPTIONS = [
  { value: "full_time", label: "Full Time" },
  { value: "part_time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "daily_wage", label: "Daily Wage" },
];

export const EMPLOYEE_DESIGNATION_OPTIONS = [
  { value: "all", label: "All Roles" },
  { value: "pharmacist", label: "Pharmacist" },
  { value: "assistant_pharmacist", label: "Assistant Pharmacist" },
  { value: "cashier", label: "Cashier" },
  { value: "salesman", label: "Salesman / Counter" },
  { value: "store_manager", label: "Store Manager" },
  { value: "delivery_rider", label: "Delivery Rider" },
  { value: "helper", label: "Store Helper / Loader" },
  { value: "cleaner", label: "Cleaner / Housekeeping" },
  { value: "security", label: "Security Guard" },
  { value: "accountant", label: "Accountant" },
  { value: "other", label: "Other Staff" },
];

export const EMPLOYEE_FORM_DESIGNATION_OPTIONS = EMPLOYEE_DESIGNATION_OPTIONS.filter(
  (o) => o.value !== "all"
);

export const SALARY_CYCLE_OPTIONS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "DAILY", label: "Daily Wage" },
];

export const SALARY_PAYMENT_PREFERENCE_OPTIONS = [
  { value: "CASH", label: "Cash Counter" },
  { value: "SPLIT", label: "Split (Cash + Bank)" },
  { value: "BANK_TRANSFER", label: "Bank Transfer (NEFT/IMPS)" },
  { value: "UPI", label: "UPI" },
  { value: "CHEQUE", label: "Cheque" },
];

export const ERP_LINK_FILTER_OPTIONS = [
  { value: "all", label: "All Staff" },
  { value: "false", label: "Payroll Only (No ERP Login)" },
  { value: "true", label: "ERP Login Linked" },
];

export const EMPLOYEE_BALANCE_FILTER_OPTIONS = [
  { value: "all", label: "All Balances" },
  { value: "dr", label: "Advance Taken (Dr)" },
  { value: "settled", label: "Clear (₹0)" },
];

export const EMPLOYEE_SORT_OPTIONS = [
  { value: "recent", label: "Recently Updated" },
  { value: "name_asc", label: "Name (A-Z)" },
  { value: "name_desc", label: "Name (Z-A)" },
  { value: "salary_desc", label: "Salary (High-Low)" },
  { value: "balance_desc", label: "Highest Balance" },
  { value: "code_asc", label: "Code (Ascending)" },
];

export const EMPLOYEE_STATUS_BADGE_MAP = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
  // Legacy fallback display labels if historical records exist
  on_leave: { label: "Active", variant: "success" },
  resigned: { label: "Inactive", variant: "secondary" },
};

export const EMPLOYEE_GENDER_OPTIONS = [
  { value: "", label: "Prefer not to say" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

export const getDesignationLabel = (value) => {
  const match = EMPLOYEE_FORM_DESIGNATION_OPTIONS.find((o) => o.value === value);
  if (match) return match.label;
  if (!value) return "Staff";
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const getEmploymentTypeLabel = (value) => {
  const match = EMPLOYEE_FORM_EMPLOYMENT_TYPE_OPTIONS.find((o) => o.value === value);
  return match?.label || "Full Time";
};

export const getSalaryCycleShort = (cycle) => {
  if (cycle === "WEEKLY") return "/ wk";
  if (cycle === "DAILY") return "/ day";
  return "/ mo";
};

export const getEmployeeInitials = (name = "") => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const extractEntityId = (entity) => {
  if (entity === null || entity === undefined) return "";
  const raw = typeof entity === "object" ? (entity._id ?? entity.id ?? "") : entity;
  if (raw === null || raw === undefined || typeof raw === "object") return "";
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined" || trimmed === "all") {
    return "";
  }
  return trimmed;
};

export const dedupeBranchesById = (list = []) => {
  const seen = new Set();
  const out = [];
  for (const branch of Array.isArray(list) ? list : []) {
    const id = extractEntityId(branch);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(branch);
  }
  return out;
};

export const filterBranchesByCompany = (branches = [], companyId = null) => {
  const cleanCompanyId = extractEntityId(companyId);
  const unique = dedupeBranchesById(branches);
  if (!cleanCompanyId) return unique;
  return unique.filter((branch) => extractEntityId(branch?.companyId) === cleanCompanyId);
};

export const resolveEmployeeDialogBranchContext = ({
  isBusinessLevel = false,
  currentBranch = null,
  companyBranches = [],
  workspaceBranches = [],
  targetCompanyId = null,
  filteredBranch = null,
} = {}) => {
  if (!isBusinessLevel) {
    const activeBranch = extractEntityId(currentBranch) ? currentBranch : null;
    return {
      availableBranches: activeBranch ? [activeBranch] : [],
      activeBranch,
      defaultBranchId: extractEntityId(activeBranch),
    };
  }

  const cleanCompanyId = extractEntityId(targetCompanyId);
  const availableBranches = cleanCompanyId
    ? filterBranchesByCompany(
        [...(companyBranches || []), ...(workspaceBranches || [])],
        cleanCompanyId
      )
    : workspaceBranches?.length > 0
      ? dedupeBranchesById(workspaceBranches)
      : dedupeBranchesById(companyBranches);

  const filteredId = extractEntityId(filteredBranch);
  const matchedFiltered = filteredId
    ? availableBranches.find((b) => extractEntityId(b) === filteredId) || null
    : null;

  const defaultBranchId =
    extractEntityId(matchedFiltered) || extractEntityId(availableBranches[0]);

  return {
    availableBranches,
    activeBranch: matchedFiltered,
    defaultBranchId,
  };
};

export const resolveEmployeeFormBranchId = ({
  mode = "create",
  employee = null,
  isBusinessLevel = false,
  activeBranch = null,
  branches = [],
} = {}) => {
  const activeId = extractEntityId(activeBranch);
  const firstBranchId = extractEntityId(branches?.[0]);

  if (mode !== "create" && employee) {
    const empBranchId =
      extractEntityId(employee.branchId) || extractEntityId(employee.branch);
    if (empBranchId) return empBranchId;
  }

  if (!isBusinessLevel) {
    return activeId || (branches?.length === 1 ? firstBranchId : "");
  }

  return activeId || firstBranchId || "";
};

export const resolveDisplayedBranchName = ({
  isCreate = false,
  formBranchId = "",
  branches = [],
  employee = null,
  activeBranch = null,
} = {}) => {
  const targetId = extractEntityId(formBranchId);
  if (targetId) {
    const matched = (branches || []).find((b) => extractEntityId(b) === targetId);
    if (matched?.name) return matched.name;
  }

  if (!isCreate && employee) {
    const empBranchId =
      extractEntityId(employee.branchId) || extractEntityId(employee.branch);
    if (!targetId || !empBranchId || empBranchId === targetId) {
      const empBranchName = employee?.branchId?.name || employee?.branch?.name;
      if (empBranchName) return empBranchName;
    }
  }

  const activeId = extractEntityId(activeBranch);
  if (activeBranch?.name && (!targetId || activeId === targetId)) {
    return activeBranch.name;
  }

  return "";
};

export const getEmployeeBalanceMeta = (emp = {}) => {
  const standing = emp?.ledgerStanding || emp || {};
  let balanceType = String(standing.balanceType || "").toLowerCase();
  let outstandingAmount = Number(standing.outstandingAmount);
  let payableBalance = Number(standing.payableBalance || 0);
  let advanceBalance = Number(standing.advanceBalance ?? emp?.advanceBalance ?? 0);

  if (!balanceType || Number.isNaN(outstandingAmount)) {
    const cr = Number(standing.totalCredit || 0);
    const dr = Number(standing.totalDebit || 0);
    if (cr > 0 || dr > 0) {
      const diff = Math.round((cr - dr) * 100) / 100;
      outstandingAmount = Math.round(Math.abs(diff) * 100) / 100;
      if (outstandingAmount <= 0.005) {
        balanceType = "settled";
        payableBalance = 0;
        advanceBalance = 0;
      } else if (diff > 0) {
        balanceType = "cr";
        payableBalance = outstandingAmount;
        advanceBalance = 0;
      } else {
        balanceType = "dr";
        payableBalance = 0;
        advanceBalance = outstandingAmount;
      }
    } else if (advanceBalance > 0.005) {
      balanceType = "dr";
      outstandingAmount = advanceBalance;
      payableBalance = 0;
    } else {
      const ob = Number(emp?.openingBalance || 0);
      const obType = String(emp?.openingBalanceType || "cr").toLowerCase();
      if (ob > 0.005) {
        balanceType = obType === "dr" ? "dr" : "cr";
        outstandingAmount = ob;
        payableBalance = balanceType === "cr" ? ob : 0;
        advanceBalance = balanceType === "dr" ? ob : 0;
      } else {
        balanceType = "settled";
        outstandingAmount = 0;
        payableBalance = 0;
        advanceBalance = 0;
      }
    }
  }

  const configuredSalary = Math.round(Number(emp?.salaryConfig?.baseSalary || 0) * 100) / 100;
  const normalizedAdvance = Math.round(advanceBalance * 100) / 100;
  const remainingOfSalary =
    balanceType === "dr" && configuredSalary > 0
      ? Math.max(0, Math.round((configuredSalary - normalizedAdvance) * 100) / 100)
      : configuredSalary;

  return {
    outstandingAmount: Math.round(outstandingAmount * 100) / 100,
    balanceType,
    payableBalance: Math.round(payableBalance * 100) / 100,
    advanceBalance: normalizedAdvance,
    configuredSalary,
    remainingOfSalary,
    totalDebit: Math.round((Number(standing.totalDebit) || 0) * 100) / 100,
    totalCredit: Math.round((Number(standing.totalCredit) || 0) * 100) / 100,
    shortTag: balanceType === "cr" ? "CR" : balanceType === "dr" ? "ADV" : "CLEAR",
    roleLabel:
      balanceType === "cr"
        ? "Balance Due"
        : balanceType === "dr"
          ? "Advance Held"
          : "Clear",
    tone: balanceType === "cr" ? "error" : balanceType === "dr" ? "warning" : "success",
  };
};
