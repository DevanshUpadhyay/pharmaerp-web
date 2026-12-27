import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Send,
  AlertCircle,
  UserCheck,
  CheckCircle2,
  Building2,
  Wallet,
  Scale,
  RotateCcw,
  Landmark,
  Users,
  ArrowLeft,
  ArrowRight,
  Receipt,
  Lock,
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
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { formatCurrency, formatISTDate, getTodayISTString } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import employeeService from "@/features/employees/services/employeeService";
import {
  getDesignationLabel,
  getEmploymentTypeLabel,
  getSalaryCycleShort,
  getEmployeeInitials,
  getEmployeeBalanceMeta,
  extractEntityId,
  resolveEmployeeDialogBranchContext,
} from "@/features/employees/constants/employee.constant";
import expenseService from "../../expenses/services/expenseService";
import { EXPENSE_CASH_PARTITION, round2 } from "../../expenses/constants/expense.constant";
import useSalaries from "../hooks/useSalaries";
import { SalarySplitPaymentPicker } from "./SalarySplitPaymentPicker";
import {
  SALARY_PAYMENT_NATURE,
  SALARY_PAYMENT_SPLIT_MODE,
  SALARY_SETTLEMENT_MODE,
  computeDirectSalaryPreview,
  computeSplitAmounts,
  generateSalaryIdempotencyKey,
  getDefaultSalaryMonthIST,
  formatSalaryMonthLabel,
  normalizeSalaryNatureParam,
  resolveSalaryEmployeeDefaults,
  buildSalaryJournalPreviewLines,
  computeEmployeeLedgerImpact,
} from "../constants/salary.constant";

const maskAcctShort = (acct = "") => {
  const s = String(acct || "").trim();
  if (!s) return "";
  return s.length > 4 ? `•••• ${s.slice(-4)}` : s;
};

const SalaryStaffSummaryCard = ({
  selectedEmployee,
  paymentNature,
  payPeriodMonth,
  expenseDate,
  preview,
  branchName,
  canSelectBranch,
  branchId,
  branchOptions,
  onBranchChange,
}) => {
  const isAdvance = paymentNature === SALARY_PAYMENT_NATURE.ADVANCE;
  const empName = selectedEmployee?.fullName || "Select Staff Employee";
  const empCode = selectedEmployee?.employeeCode || "SAL-NEW";
  const statusLabel = !selectedEmployee
    ? "Awaiting Pick"
    : selectedEmployee.status === "on_leave"
      ? "On Leave"
      : "Active";
  const statusColor = !selectedEmployee
    ? "neutral"
    : selectedEmployee.status === "on_leave"
      ? "warning"
      : "success";

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
      <div className="flex items-start gap-3 min-w-0">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast font-bold text-base tracking-wide shadow-2xs">
          {selectedEmployee ? getEmployeeInitials(empName) : "ST"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-text truncate leading-snug">{empName}</div>
          <div className="mt-1 flex items-center gap-1.5 flex-nowrap overflow-hidden">
            <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
              {empCode}
            </span>
            <UIBadge variant="dot" size="xs" color={statusColor} className="shrink-0">
              {statusLabel}
            </UIBadge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Role</div>
          <div className="font-semibold text-text truncate mt-0.5">
            {selectedEmployee ? getDesignationLabel(selectedEmployee.designation) : "—"}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Base Rate
          </div>
          <div className="font-mono font-semibold text-text truncate mt-0.5 tabular-nums">
            {selectedEmployee ? (
              <>
                {formatCurrency(selectedEmployee.salaryConfig?.baseSalary || 0)}
                <span className="text-[10.5px] font-sans font-normal text-text-muted ml-0.5">
                  {getSalaryCycleShort(selectedEmployee.salaryConfig?.salaryCycle)}
                </span>
              </>
            ) : (
              "—"
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Branch
          </div>
          {canSelectBranch ? (
            <select
              value={branchId || ""}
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
          <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
            {isAdvance ? "Advance Date" : "Period"}
          </div>
          <div className="font-mono font-semibold text-text truncate mt-0.5">
            {isAdvance ? formatISTDate(expenseDate) : formatSalaryMonthLabel(payPeriodMonth)}
          </div>
          {!isAdvance && (
            <div className="text-[10px] text-text-muted truncate font-mono">
              {formatISTDate(expenseDate)}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-text-muted">
            {isAdvance ? "Advance Payable Now" : "Net Payable Now"}
          </span>
          <span className="text-base font-bold font-mono tabular-nums text-text shrink-0">
            {formatCurrency(preview.netPayable)}
          </span>
        </div>
        {preview.advanceRecoveredAmount > 0.005 && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
            <span className="text-text-muted">
              Gross <strong className="font-mono text-text">{formatCurrency(preview.salaryAmount)}</strong>
            </span>
            <span className="font-mono font-semibold tabular-nums text-warning">
              -{formatCurrency(preview.advanceRecoveredAmount)} Adv
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

const RecordSalaryDialogContent = ({
  onClose,
  onSuccess,
  initialEmployee = null,
  initialEmployeeId = "",
  initialNature = SALARY_PAYMENT_NATURE.SALARY,
  initialMonth = "",
  companyId: propCompanyId = null,
  branchId: propBranchId = "",
  lockEmployee = false,
}) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const companyFilter = useCompanyFilter();
  const {
    branches: companyBranches = [],
    workspaceBranches = [],
    getCompanyBranches,
    getWorkspaceBranches,
  } = useBranch();
  const { isMutating, recordSalary } = useSalaries();

  const normalizedInitialNature = normalizeSalaryNatureParam(initialNature);
  const resolvedTargetCompanyId = isBusinessLevel
    ? extractEntityId(propCompanyId) ||
      extractEntityId(companyFilter?.queryCompanyId) ||
      extractEntityId(companyFilter?.activeCompanyId) ||
      ""
    : "";

  const branchContext = useMemo(
    () =>
      resolveEmployeeDialogBranchContext({
        isBusinessLevel,
        currentBranch,
        companyBranches,
        workspaceBranches,
        targetCompanyId: resolvedTargetCompanyId || null,
        filteredBranch: propBranchId ? { _id: extractEntityId(propBranchId) } : null,
      }),
    [
      isBusinessLevel,
      currentBranch,
      companyBranches,
      workspaceBranches,
      resolvedTargetCompanyId,
      propBranchId,
    ]
  );

  // Hydrate branch directory once per scope if needed at Business HQ
  const fetchedBranchScopesRef = useRef(new Set());
  useEffect(() => {
    if (!isBusinessLevel || branchContext.availableBranches.length > 0) return;
    const scopeKey = resolvedTargetCompanyId || "__workspace__";
    if (fetchedBranchScopesRef.current.has(scopeKey)) return;
    fetchedBranchScopesRef.current.add(scopeKey);
    if (resolvedTargetCompanyId) {
      getCompanyBranches?.(resolvedTargetCompanyId).catch(() => {});
    } else {
      getWorkspaceBranches?.().catch(() => {});
    }
  }, [
    isBusinessLevel,
    resolvedTargetCompanyId,
    branchContext.availableBranches.length,
    getCompanyBranches,
    getWorkspaceBranches,
  ]);

  const initialEmpDefaults = resolveSalaryEmployeeDefaults({
    employee: initialEmployee,
    paymentNature: normalizedInitialNature,
    isBusinessLevel,
  });

  const initialEmpBranchId = extractEntityId(initialEmployee?.branchId || initialEmployee?.branch);
  const initialDialogBranchId = !isBusinessLevel
    ? extractEntityId(currentBranch)
    : initialEmpBranchId || extractEntityId(propBranchId) || "";

  const [formTab, setFormTab] = useState("details"); // "details" | "settlement" | "ledger"
  const [branchId, setBranchId] = useState(initialDialogBranchId);
  const [payPeriodMonth, setPayPeriodMonth] = useState(
    initialMonth && /^\d{4}-\d{2}$/.test(initialMonth)
      ? initialMonth
      : getDefaultSalaryMonthIST()
  );
  const [expenseDate, setExpenseDate] = useState(() => getTodayISTString());
  const [idempotencyKey] = useState(() => generateSalaryIdempotencyKey());

  const [employeeId, setEmployeeId] = useState(
    extractEntityId(initialEmployee) || extractEntityId(initialEmployeeId)
  );
  const [fetchedEmployees, setFetchedEmployees] = useState(() =>
    initialEmployee ? [initialEmployee] : []
  );
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);

  const [paymentNature, setPaymentNature] = useState(normalizedInitialNature);
  const [salaryAmount, setSalaryAmount] = useState(initialEmpDefaults.salaryAmount);
  const [billReferenceNumber, setBillReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [localError, setLocalError] = useState("");

  const [paymentSplitMode, setPaymentSplitMode] = useState(initialEmpDefaults.paymentSplitMode);
  const [cashPayment, setCashPayment] = useState({
    amount: initialEmpDefaults.cashAmount,
    sourceType: isBusinessLevel ? "COMPANY_CASH" : "CASH_COUNTER",
    cashPartition: isBusinessLevel ? null : EXPENSE_CASH_PARTITION.RUNNING,
    denominations: [],
    note: "",
  });
  const [bankPayment, setBankPayment] = useState({
    amount: initialEmpDefaults.bankAmount,
    bankAccountId: "",
    paymentMode: "BANK_TRANSFER",
    referenceNumber: "",
    chequeNumber: "",
    note: "",
  });

  const [paymentSourcesState, setPaymentSourcesState] = useState({
    key: "",
    data: null,
    error: "",
  });
  const [isLoadingSources, setIsLoadingSources] = useState(false);

  // Derive active branch cleanly in render so Store mode never touches another store
  const effectiveBranchFilterId = useMemo(() => {
    if (!isBusinessLevel) return extractEntityId(currentBranch);
    if (!branchId) return "";
    const validInCompany =
      branchContext.availableBranches.length === 0 ||
      branchContext.availableBranches.some((b) => extractEntityId(b) === branchId);
    return validInCompany ? branchId : "";
  }, [isBusinessLevel, currentBranch, branchId, branchContext.availableBranches]);

  // Load scoped active employees directly (avoids clobbering EmployeesPage Redux state)
  useEffect(() => {
    let cancelled = false;
    const loadActiveStaff = async () => {
      setIsLoadingEmployees(true);
      try {
        const res = await employeeService.getEmployees({
          companyId: resolvedTargetCompanyId || undefined,
          branchId: effectiveBranchFilterId || (isBusinessLevel ? "all" : undefined),
          status: "active",
          all: true,
        });
        const list = Array.isArray(res.data?.data?.employees) ? res.data.data.employees : [];
        if (cancelled) return;
        // If initialEmployee was passed or initialEmployeeId matches, ensure it remains selectable
        setFetchedEmployees(() => {
          if (initialEmployee && !list.some((e) => String(e._id) === String(initialEmployee._id))) {
            return [initialEmployee, ...list];
          }
          return list;
        });
      } catch {
        if (!cancelled) {
          setFetchedEmployees(initialEmployee ? [initialEmployee] : []);
        }
      } finally {
        if (!cancelled) setIsLoadingEmployees(false);
      }
    };
    loadActiveStaff();
    return () => {
      cancelled = true;
    };
  }, [resolvedTargetCompanyId, effectiveBranchFilterId, isBusinessLevel, initialEmployee]);

  const hydratedPrefillRef = useRef(Boolean(initialEmployee));

  // Resolve full employee record & prefill defaults if opened via URL ?employeeId=...
  useEffect(() => {
    const cleanTargetId = extractEntityId(initialEmployeeId);
    if (!cleanTargetId || initialEmployee) return;
    let cancelled = false;
    employeeService
      .getEmployeeById(cleanTargetId)
      .then((res) => {
        const emp = res.data?.data;
        if (cancelled || !emp?._id) return;
        setFetchedEmployees((prev) =>
          prev.some((row) => String(row._id) === String(emp._id)) ? prev : [emp, ...prev]
        );
        if (!hydratedPrefillRef.current) {
          hydratedPrefillRef.current = true;
          const defaults = resolveSalaryEmployeeDefaults({
            employee: emp,
            paymentNature: normalizedInitialNature,
            isBusinessLevel,
          });
          setSalaryAmount(defaults.salaryAmount);
          setPaymentSplitMode(defaults.paymentSplitMode);
          setCashPayment((prev) => ({
            ...prev,
            sourceType: isBusinessLevel ? "COMPANY_CASH" : "CASH_COUNTER",
            cashPartition: isBusinessLevel
              ? null
              : prev.cashPartition || EXPENSE_CASH_PARTITION.RUNNING,
            amount: defaults.cashAmount,
            denominations: [],
          }));
          setBankPayment((prev) => ({ ...prev, amount: defaults.bankAmount }));
          const empBranch = extractEntityId(emp.branchId || emp.branch);
          if (empBranch && isBusinessLevel) {
            setBranchId(empBranch);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialEmployeeId, initialEmployee, normalizedInitialNature, isBusinessLevel]);

  const activeEmployees = useMemo(
    () =>
      (fetchedEmployees || []).filter(
        (e) => e.status === "active" || e.status === "on_leave"
      ),
    [fetchedEmployees]
  );

  const selectedEmployee = useMemo(
    () =>
      activeEmployees.find((e) => String(e._id) === String(employeeId)) ||
      (initialEmployee && String(initialEmployee._id) === String(employeeId)
        ? initialEmployee
        : null),
    [activeEmployees, employeeId, initialEmployee]
  );

  const effectiveSourceBranchId =
    extractEntityId(selectedEmployee?.branchId || selectedEmployee?.branch) ||
    effectiveBranchFilterId ||
    extractEntityId(currentBranch);

  const effectiveSourceCompanyId =
    extractEntityId(selectedEmployee?.companyId || selectedEmployee?.company) ||
    resolvedTargetCompanyId;

  const sourceCacheKey = effectiveSourceBranchId
    ? `${effectiveSourceCompanyId || "auto"}:${effectiveSourceBranchId}`
    : isBusinessLevel && effectiveSourceCompanyId
      ? `${effectiveSourceCompanyId}:hq`
      : "";

  const matchedSourcesState =
    sourceCacheKey && paymentSourcesState.key === sourceCacheKey
      ? paymentSourcesState
      : null;

  const paymentSources = matchedSourcesState?.data || null;
  const paymentSourcesError = matchedSourcesState?.error || "";

  // Load branch Cash Counter, Company Cash (HQ), & Company Bank Accounts
  useEffect(() => {
    if (!effectiveSourceBranchId && !(isBusinessLevel && effectiveSourceCompanyId)) return;
    let cancelled = false;
    const targetBranch = effectiveSourceBranchId ? String(effectiveSourceBranchId) : "";
    const targetCompany = effectiveSourceCompanyId ? String(effectiveSourceCompanyId) : "";
    const reqKey = targetBranch ? `${targetCompany || "auto"}:${targetBranch}` : `${targetCompany}:hq`;
    const fetchSources = async () => {
      setIsLoadingSources(true);
      try {
        const res = await expenseService.getPaymentSources({
          ...(targetBranch ? { branchId: targetBranch } : {}),
          ...(targetCompany ? { companyId: targetCompany } : {}),
        });
        const data = res.data?.data ?? null;
        if (cancelled) return;
        setPaymentSourcesState({ key: reqKey, data, error: "" });
        const banks = data?.bankAccounts || [];
        const primary = banks.find((b) => b.isPrimary) || banks[0];
        setBankPayment((prev) => {
          const currentStillValid = banks.some((b) => String(b._id) === String(prev.bankAccountId));
          if (currentStillValid) return prev;
          return { ...prev, bankAccountId: primary?._id ? String(primary._id) : "" };
        });
      } catch (err) {
        if (!cancelled) {
          const errMsg =
            err?.response?.data?.message ||
            err?.message ||
            "Unable to load Cash and Bank sources.";
          setPaymentSourcesState({ key: reqKey, data: null, error: errMsg });
        }
      } finally {
        if (!cancelled) setIsLoadingSources(false);
      }
    };
    fetchSources();
    return () => {
      cancelled = true;
    };
  }, [effectiveSourceBranchId, effectiveSourceCompanyId, isBusinessLevel]);

  const existingAdvBal = round2(
    Math.max(
      Number(selectedEmployee?.advanceBalance || 0),
      Number(selectedEmployee?.ledgerStanding?.advanceBalance || 0)
    )
  );

  const profileBaseSalary = round2(Number(selectedEmployee?.salaryConfig?.baseSalary || 0));
  const isAdvanceNature = paymentNature === SALARY_PAYMENT_NATURE.ADVANCE;
  const effectiveSalaryAmountValue = isAdvanceNature
    ? salaryAmount
    : selectedEmployee
      ? profileBaseSalary > 0
        ? String(profileBaseSalary)
        : "0"
      : "";

  const fixedAdvanceRecovery =
    isAdvanceNature || !selectedEmployee || profileBaseSalary <= 0
      ? 0
      : round2(Math.min(existingAdvBal, profileBaseSalary));

  const remainingAdvanceCarryForward = round2(
    Math.max(0, existingAdvBal - fixedAdvanceRecovery)
  );

  const preview = useMemo(
    () =>
      computeDirectSalaryPreview({
        paymentNature,
        salaryAmount: Number(effectiveSalaryAmountValue) || 0,
        advanceRecoveredAmount: fixedAdvanceRecovery,
        employeeAdvanceBalance: existingAdvBal,
      }),
    [paymentNature, effectiveSalaryAmountValue, fixedAdvanceRecovery, existingAdvBal]
  );

  const syncPaymentTargets = useCallback(
    (nextPayNow, mode) => {
      const target = round2(nextPayNow);
      const banks = paymentSources?.bankAccounts || [];
      const currentStillValid = banks.some((b) => String(b._id) === String(bankPayment.bankAccountId));
      const preferredBankId = currentStillValid
        ? bankPayment.bankAccountId
        : banks.find((b) => b.isPrimary)?._id || banks[0]?._id || "";
      const cashSourceType = isBusinessLevel ? "COMPANY_CASH" : "CASH_COUNTER";
      const nextCashPartition = (prev) =>
        isBusinessLevel ? null : prev.cashPartition || EXPENSE_CASH_PARTITION.RUNNING;

      if (
        mode === SALARY_PAYMENT_SPLIT_MODE.CASH ||
        mode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
      ) {
        setCashPayment((prev) => ({
          ...prev,
          sourceType: cashSourceType,
          cashPartition: nextCashPartition(prev),
          amount: target,
          denominations: [],
        }));
        setBankPayment((prev) => ({ ...prev, bankAccountId: preferredBankId, amount: 0 }));
      } else if (mode === SALARY_PAYMENT_SPLIT_MODE.BANK) {
        setBankPayment((prev) => ({
          ...prev,
          bankAccountId: preferredBankId,
          amount: target,
        }));
        setCashPayment((prev) => ({
          ...prev,
          sourceType: cashSourceType,
          cashPartition: nextCashPartition(prev),
          amount: 0,
          denominations: [],
        }));
      } else {
        const split = computeSplitAmounts({ netPayable: target, mode: "half" });
        setCashPayment((prev) => ({
          ...prev,
          sourceType: cashSourceType,
          cashPartition: nextCashPartition(prev),
          amount: split.cashAmount,
          denominations: [],
        }));
        setBankPayment((prev) => ({
          ...prev,
          bankAccountId: preferredBankId,
          amount: split.bankAmount,
        }));
      }
    },
    [bankPayment.bankAccountId, isBusinessLevel, paymentSources?.bankAccounts]
  );

  const clearErrorField = (field) => {
    setLocalError("");
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleEmployeePick = (nextEmpId) => {
    clearErrorField("employeeId");
    clearErrorField("settlement");
    setEmployeeId(nextEmpId);
    const emp = activeEmployees.find((e) => String(e._id) === String(nextEmpId)) || null;
    if (!emp) return;

    if (isBusinessLevel) {
      const empBranch = extractEntityId(emp.branchId || emp.branch);
      if (empBranch) setBranchId(empBranch);
    }

    const defaults = resolveSalaryEmployeeDefaults({
      employee: emp,
      paymentNature,
      isBusinessLevel,
    });
    setSalaryAmount(defaults.salaryAmount);
    setPaymentSplitMode(defaults.paymentSplitMode);
    syncPaymentTargets(defaults.netPayable, defaults.paymentSplitMode);
  };

  const handleBranchSwitch = (nextBranchId) => {
    setLocalError("");
    setBranchId(nextBranchId);
    // Clear selected employee if they belong to a different branch than newly selected one
    if (nextBranchId && selectedEmployee) {
      const empBranch = extractEntityId(selectedEmployee.branchId || selectedEmployee.branch);
      if (empBranch && empBranch !== nextBranchId) {
        setEmployeeId("");
        setSalaryAmount("");
        syncPaymentTargets(0, paymentSplitMode);
      }
    }
  };

  const handleAmountChange = (val) => {
    if (!isAdvanceNature) return;
    clearErrorField("salaryAmount");
    clearErrorField("settlement");
    setSalaryAmount(val);
    const numAmt = Math.max(0, round2(Number(val) || 0));
    syncPaymentTargets(numAmt, paymentSplitMode);
  };

  const handleNatureChange = (nextNature) => {
    clearErrorField("salaryAmount");
    clearErrorField("settlement");
    setPaymentNature(nextNature);
    const defaults = resolveSalaryEmployeeDefaults({
      employee: selectedEmployee,
      paymentNature: nextNature,
      isBusinessLevel,
    });
    setSalaryAmount(defaults.salaryAmount);
    if (selectedEmployee) {
      setPaymentSplitMode(defaults.paymentSplitMode);
      syncPaymentTargets(defaults.netPayable, defaults.paymentSplitMode);
    } else {
      syncPaymentTargets(0, paymentSplitMode);
    }
  };

  const handleReset = () => {
    setErrors({});
    setLocalError("");
    setBillReferenceNumber("");
    setNotes("");
    setPayPeriodMonth(getDefaultSalaryMonthIST());
    setExpenseDate(getTodayISTString());

    if (lockEmployee && initialEmployee) {
      const defaults = resolveSalaryEmployeeDefaults({
        employee: initialEmployee,
        paymentNature: SALARY_PAYMENT_NATURE.SALARY,
        isBusinessLevel,
      });
      setPaymentNature(SALARY_PAYMENT_NATURE.SALARY);
      setSalaryAmount(defaults.salaryAmount);
      setPaymentSplitMode(defaults.paymentSplitMode);
      syncPaymentTargets(defaults.netPayable, defaults.paymentSplitMode);
      return;
    }

    const defaultMode = isBusinessLevel
      ? SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
      : SALARY_PAYMENT_SPLIT_MODE.CASH;
    setEmployeeId("");
    setPaymentNature(SALARY_PAYMENT_NATURE.SALARY);
    setSalaryAmount("");
    setPaymentSplitMode(defaultMode);
    setCashPayment((prev) => ({
      ...prev,
      sourceType: isBusinessLevel ? "COMPANY_CASH" : "CASH_COUNTER",
      cashPartition: isBusinessLevel ? null : EXPENSE_CASH_PARTITION.RUNNING,
      amount: 0,
      denominations: [],
      note: "",
    }));
    setBankPayment((prev) => ({
      ...prev,
      amount: 0,
      referenceNumber: "",
      chequeNumber: "",
      note: "",
    }));
  };

  const branchOptions = useMemo(
    () => [
      { value: "", label: "All Branches" },
      ...branchContext.availableBranches.map((b) => ({
        value: extractEntityId(b),
        label: b.branchCode ? `${b.name} (${b.branchCode})` : b.name,
      })),
    ],
    [branchContext.availableBranches]
  );

  const employeeOptions = useMemo(
    () =>
      activeEmployees.map((e) => {
        const empBranchName = isBusinessLevel ? e.branchId?.name || e.branch?.name : "";
        const baseLabel = `${e.fullName} (${e.employeeCode}) · ${getDesignationLabel(e.designation)}`;
        return {
          value: String(e._id),
          label: empBranchName ? `${baseLabel} · ${empBranchName}` : baseLabel,
        };
      }),
    [activeEmployees, isBusinessLevel]
  );

  const alreadyPaidThisMonth = Boolean(
    selectedEmployee &&
      paymentNature === SALARY_PAYMENT_NATURE.SALARY &&
      selectedEmployee.lastSalaryPeriodMonth === payPeriodMonth
  );

  const selectedBank = useMemo(
    () =>
      (paymentSources?.bankAccounts || []).find(
        (b) => String(b._id) === String(bankPayment.bankAccountId)
      ) || null,
    [paymentSources?.bankAccounts, bankPayment.bankAccountId]
  );

  const isCashOnlyMode =
    paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH ||
    paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH;
  const isCompanyCashMode = isBusinessLevel
    ? isCashOnlyMode || paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT
    : paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH;

  const cashShare =
    preview.paidNow <= 0.005
      ? 0
      : isCashOnlyMode
        ? preview.paidNow
        : paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT
          ? round2(cashPayment.amount || 0)
          : 0;

  const bankShare =
    preview.paidNow <= 0.005
      ? 0
      : paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK
        ? preview.paidNow
        : paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT
          ? round2(bankPayment.amount || 0)
          : 0;

  const journalPreview = useMemo(
    () =>
      buildSalaryJournalPreviewLines({
        salaryAmount: preview.salaryAmount,
        isAdvance: preview.isAdvance,
        employeeName: selectedEmployee?.fullName || "Employee",
        employeeCode: selectedEmployee?.employeeCode || "EMP",
        cashShare,
        bankShare,
        cashPartition: isCompanyCashMode ? "company" : cashPayment.cashPartition,
        bankAccountName: selectedBank?.accountName || "",
        paymentMode: bankPayment.paymentMode || "BANK",
      }),
    [
      preview.salaryAmount,
      preview.isAdvance,
      selectedEmployee?.fullName,
      selectedEmployee?.employeeCode,
      cashShare,
      bankShare,
      isCompanyCashMode,
      cashPayment.cashPartition,
      selectedBank?.accountName,
      bankPayment.paymentMode,
    ]
  );

  const currentStanding = useMemo(
    () => getEmployeeBalanceMeta(selectedEmployee || {}),
    [selectedEmployee]
  );

  const postLedgerImpact = useMemo(
    () =>
      computeEmployeeLedgerImpact({
        employee: selectedEmployee,
        paymentNature,
        salaryAmount: preview.salaryAmount,
        paidNow: preview.paidNow,
      }),
    [selectedEmployee, paymentNature, preview.salaryAmount, preview.paidNow]
  );

  const needCash =
    preview.paidNow > 0.005 &&
    (isCashOnlyMode || paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT);
  const needBank =
    preview.paidNow > 0.005 &&
    (paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.BANK ||
      paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT);

  const cashDenomSum = useMemo(
    () =>
      round2(
        (cashPayment.denominations || []).reduce(
          (s, d) => s + Number(d.denomination) * Number(d.quantity),
          0
        )
      ),
    [cashPayment.denominations]
  );

  const companyCashInfo = paymentSources?.companyCash || null;
  const isCashMatched =
    !needCash ||
    (Math.abs(cashDenomSum - cashShare) <= 0.01 &&
      (!isCompanyCashMode ||
        (Boolean(companyCashInfo?.isInitialized) &&
          cashShare <= Number(companyCashInfo?.totalBalance || 0) + 0.005)));
  const isBankReady =
    !needBank ||
    (bankShare > 0 &&
      Boolean(bankPayment.bankAccountId) &&
      (!selectedBank || bankShare <= Number(selectedBank.balance || 0) + 0.005));

  const validateAndJump = () => {
    const nextErrors = {};
    let msg = "";

    if (!selectedEmployee) {
      nextErrors.employeeId = "Select an employee first.";
      msg = msg || "Please select an employee first.";
    }
    if (
      paymentNature !== SALARY_PAYMENT_NATURE.ADVANCE &&
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(payPeriodMonth || "").trim())
    ) {
      nextErrors.payPeriodMonth = "Select valid salary month (YYYY-MM).";
      msg = msg || "Please choose a valid salary period month.";
    }
    if (!expenseDate) {
      nextErrors.expenseDate = "Payment date is required.";
      msg = msg || "Please select a valid IST payment date.";
    }
    if (preview.salaryAmount <= 0) {
      nextErrors.salaryAmount = !preview.isAdvance
        ? "Base salary is ₹0 on this employee's profile. Update Base Salary in Employees first."
        : "Enter advance amount greater than ₹0.";
      msg = msg || nextErrors.salaryAmount;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setLocalError(msg);
      setFormTab("details");
      uiToast.error(msg);
      return false;
    }

    if (!msg && preview.paidNow > 0.005) {
      if (needCash) {
        if (cashShare <= 0) {
          msg = "Cash payout share must be greater than zero.";
        } else if (isCompanyCashMode) {
          if (!isBusinessLevel || !paymentSources?.allowCompanyCash) {
            msg = "Company Cash is only available at Business HQ level.";
          } else if (!companyCashInfo?.isInitialized) {
            msg = "Company Cash vault is not initialized yet. Initialize Company Cash or pay via Bank.";
          } else if (cashShare > Number(companyCashInfo?.totalBalance || 0) + 0.005) {
            msg = `Insufficient Company Cash balance (${formatCurrency(companyCashInfo?.totalBalance || 0)}).`;
          } else if (Math.abs(cashDenomSum - cashShare) > 0.01) {
            msg = `Company Cash denominations (${formatCurrency(cashDenomSum)}) must equal payout amount (${formatCurrency(cashShare)}).`;
          }
        } else if (!isCashMatched) {
          msg = `Cash denominations (${formatCurrency(
            cashDenomSum
          )}) must equal cash share (${formatCurrency(cashShare)}).`;
        }
      }

      if (!msg && needBank) {
        if (bankShare <= 0 || !bankPayment.bankAccountId) {
          msg = "Select a Company Bank Account for bank payout.";
        } else if (selectedBank && bankShare > Number(selectedBank.balance || 0) + 0.005) {
          msg = `Insufficient balance in ${selectedBank.accountName} (${formatCurrency(
            selectedBank.balance || 0
          )}).`;
        }
      }

      if (
        !msg &&
        paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.SPLIT &&
        Math.abs(round2(cashShare + bankShare) - preview.paidNow) > 0.01
      ) {
        msg = isBusinessLevel
          ? "Company Cash + Bank Account shares must equal Paid Now amount."
          : "Cash Counter + Bank Account shares must equal Paid Now amount.";
      }
    }

    if (msg) {
      setErrors({ settlement: msg });
      setLocalError(msg);
      setFormTab("settlement");
      uiToast.error(msg);
      return false;
    }

    setErrors({});
    setLocalError("");
    return true;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!validateAndJump()) return;

    const resolvedSplitMode =
      isBusinessLevel && paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH
        ? SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
        : !isBusinessLevel && paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
          ? SALARY_PAYMENT_SPLIT_MODE.CASH
          : paymentSplitMode;

    const payload = {
      employeeId: selectedEmployee._id,
      paymentNature,
      ...(preview.isAdvance ? {} : { payPeriodMonth }),
      expenseDate,
      salaryAmount: preview.salaryAmount,
      advanceRecoveredAmount: preview.advanceRecoveredAmount,
      settlementMode: SALARY_SETTLEMENT_MODE.FULL,
      ...(preview.paidNow > 0.005 ? { paymentSplitMode: resolvedSplitMode } : {}),
      billReferenceNumber: billReferenceNumber.trim() || undefined,
      notes: notes.trim(),
      idempotencyKey,
      ...(needCash
        ? {
            cashPayment: {
              ...cashPayment,
              sourceType: isCompanyCashMode ? "COMPANY_CASH" : "CASH_COUNTER",
              cashPartition: isCompanyCashMode
                ? null
                : cashPayment.cashPartition || EXPENSE_CASH_PARTITION.RUNNING,
              amount: cashShare,
              branchId: effectiveSourceBranchId ? String(effectiveSourceBranchId) : null,
            },
          }
        : {}),
      ...(needBank
        ? {
            bankPayment: {
              ...bankPayment,
              amount: bankShare,
            },
          }
        : {}),
    };

    try {
      const created = await recordSalary(payload);
      const toastMsg =
        preview.paidNow <= 0.005
          ? `Booked ${formatCurrency(preview.salaryAmount)} salary voucher — ${
              created?.expenseNumber || "Recorded"
            }`
          : `Paid ${formatCurrency(preview.paidNow)} — ${created?.expenseNumber || "Recorded"}`;
      uiToast.success(toastMsg);
      await onSuccess?.(created);
    } catch (err) {
      const msg =
        typeof err === "string" ? err : err?.message || "Failed to record salary payment.";
      setLocalError(msg);
      uiToast.error(msg);
    }
  };

  const empBank = selectedEmployee?.salaryConfig?.bankDetails || {};
  const empUpi = selectedEmployee?.salaryConfig?.upiId || "";
  const hasEmpBank = Boolean(
    empBank.accountNumber || empBank.bankName || empBank.ifscCode || empUpi
  );

  const selectedBranchLabel =
    selectedEmployee?.branchId?.name ||
    selectedEmployee?.branch?.name ||
    branchContext.availableBranches.find(
      (b) => extractEntityId(b) === String(effectiveSourceBranchId)
    )?.name ||
    currentBranch?.name ||
    "—";

  const settlementReady =
    preview.salaryAmount > 0 &&
    (preview.paidNow <= 0.005 || (isCashMatched && isBankReady));

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>
            {preview.isAdvance ? "Issue Advance" : "Record Salary"}
          </UIModalTitle>
          <UIBadge size="xs" color={preview.isAdvance ? "warning" : "info"} variant="soft">
            {preview.isAdvance ? "ISSUE ADVANCE" : "RECORD SALARY"}
          </UIBadge>
          <UIBadge size="xs" color="neutral" variant="outline">
            {preview.paidNow <= 0.005 && !preview.isAdvance
              ? "ADVANCE ADJUSTED"
              : isBusinessLevel && paymentSplitMode === SALARY_PAYMENT_SPLIT_MODE.CASH
                ? SALARY_PAYMENT_SPLIT_MODE.COMPANY_CASH
                : paymentSplitMode}
          </UIBadge>
          {journalPreview.isBalanced && (
            <UIBadge size="xs" color="success" variant="dot">
              GL Balanced
            </UIBadge>
          )}
        </div>
        <UIModalDescription>
          {isBusinessLevel
            ? "Company Cash (HQ Pool), Company Bank & UPI settlement — posts immediately to General Ledger & Expense."
            : "Direct Branch Cash Counter, Company Bank & UPI settlement — posts immediately to General Ledger & Expense."}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Landscape Column (Locked Staff Snapshot & Live Settlement KPIs) */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          <SalaryStaffSummaryCard
            selectedEmployee={selectedEmployee}
            paymentNature={paymentNature}
            payPeriodMonth={payPeriodMonth}
            expenseDate={expenseDate}
            preview={preview}
            branchName={selectedBranchLabel}
            canSelectBranch={
              isBusinessLevel && !lockEmployee && branchContext.availableBranches.length > 1
            }
            branchId={effectiveBranchFilterId}
            branchOptions={branchOptions}
            onBranchChange={handleBranchSwitch}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">
                {isCompanyCashMode ? "Company Cash" : "Cash Share"}
              </div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                {formatCurrency(cashShare)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3">
              <div className="text-[10.5px] font-medium text-text-muted">Bank Payout</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-info">
                {formatCurrency(bankShare)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">Current Account Bal.</span>
              <span
                className={cn(
                  "font-mono font-bold tabular-nums",
                  currentStanding.balanceType === "cr"
                    ? "text-error"
                    : currentStanding.balanceType === "dr"
                      ? "text-warning"
                      : "text-success"
                )}
              >
                {currentStanding.balanceType === "settled"
                  ? "Settled"
                  : `${formatCurrency(currentStanding.outstandingAmount)} ${currentStanding.shortTag}`}
              </span>
            </div>

            {selectedEmployee && preview.salaryAmount > 0 && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                <span className="text-text-muted">After This Entry</span>
                <span
                  className={cn(
                    "font-mono font-bold tabular-nums",
                    postLedgerImpact.balanceType === "cr"
                      ? "text-error"
                      : postLedgerImpact.balanceType === "dr"
                        ? "text-warning"
                        : "text-success"
                  )}
                >
                  {postLedgerImpact.balanceType === "settled"
                    ? "Settled"
                    : `${formatCurrency(postLedgerImpact.outstandingAmount)} ${postLedgerImpact.shortTag}`}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
              <span className="text-text-muted inline-flex items-center gap-1 shrink-0">
                <Landmark className="size-3" />
                Staff Bank:
              </span>
              <span className="font-mono text-text truncate max-w-[165px]">
                {hasEmpBank
                  ? [empBank.bankName, maskAcctShort(empBank.accountNumber), empUpi]
                      .filter(Boolean)
                      .join(" · ")
                  : "Not saved"}
              </span>
            </div>

            {selectedEmployee && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                <span className="text-text-muted">Last Paid Month</span>
                <span className="font-mono font-medium text-text">
                  {selectedEmployee.lastSalaryPeriodMonth
                    ? formatSalaryMonthLabel(selectedEmployee.lastSalaryPeriodMonth)
                    : "No prior slip"}
                </span>
              </div>
            )}
          </div>
        </aside>

        {/* Right Landscape Form Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          <form
            id="record-salary-dialog-form"
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 flex flex-col overflow-hidden gap-4"
          >
            {localError && (
              <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{localError}</span>
              </div>
            )}

            <div className="shrink-0">
              <UITabs
                activeTab={formTab}
                onChange={setFormTab}
                size="sm"
                tabs={[
                  {
                    id: "details",
                    label: preview.isAdvance ? "1. Staff & Advance Details" : "1. Staff & Salary Details",
                    icon: <Users className="size-3.5" />,
                  },
                  {
                    id: "settlement",
                    label: "2. Cash / Bank Settlement",
                    icon: <Wallet className="size-3.5" />,
                    badge:
                      preview.salaryAmount > 0
                        ? settlementReady
                          ? "Ready"
                          : "Check"
                        : undefined,
                  },
                  {
                    id: "ledger",
                    label: "3. Summary & GL Preview",
                    icon: <Scale className="size-3.5" />,
                    badge: journalPreview.lines.length || undefined,
                  },
                ]}
              />
            </div>

            {formTab === "details" ? (
              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                {/* Staff & Payment Nature Card */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <UserCheck className="size-3.5 text-primary" />
                      Staff Member & Payment Nature
                    </div>
                    {selectedEmployee && (
                      <UIBadge size="xs" color="neutral" variant="outline">
                        {getEmploymentTypeLabel(selectedEmployee.employmentType)} · Pref:{" "}
                        {selectedEmployee.salaryConfig?.defaultPaymentPreference || "CASH"}
                      </UIBadge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
                    <div className="lg:col-span-7 min-w-0">
                      <UISelect
                        label="Select Staff Employee *"
                        size="sm"
                        value={employeeId}
                        onChange={handleEmployeePick}
                        options={employeeOptions}
                        isSearchable
                        disabled={lockEmployee || isMutating}
                        searchPlaceholder="Search employee name, code, role..."
                        placeholder={isLoadingEmployees ? "Loading staff..." : "Choose employee"}
                        error={errors.employeeId}
                      />
                    </div>

                    <div className="lg:col-span-5 min-w-0">
                      <label className="block text-xs font-medium text-text mb-1">
                        Payment Type
                      </label>
                      <div className="grid grid-cols-2 h-8.5 p-0.5 rounded-lg border border-border bg-bg gap-1">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => handleNatureChange(SALARY_PAYMENT_NATURE.SALARY)}
                          className={cn(
                            "rounded-md text-xs font-semibold transition-all cursor-pointer active:scale-[0.98]",
                            paymentNature === SALARY_PAYMENT_NATURE.SALARY
                              ? "bg-primary text-primary-contrast shadow-2xs"
                              : "text-text-muted hover:text-text"
                          )}
                        >
                          Record Salary
                        </button>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => handleNatureChange(SALARY_PAYMENT_NATURE.ADVANCE)}
                          className={cn(
                            "rounded-md text-xs font-semibold transition-all cursor-pointer active:scale-[0.98]",
                            paymentNature === SALARY_PAYMENT_NATURE.ADVANCE
                              ? "bg-primary text-primary-contrast shadow-2xs"
                              : "text-text-muted hover:text-text"
                          )}
                        >
                          Issue Advance
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Amount, Period & Narration Card */}
                <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <Receipt className="size-3.5 text-primary" />
                      {preview.isAdvance ? "Advance Amount, Date & Notes" : "Salary Amount, Month & Notes"}
                    </div>
                    {!preview.isAdvance && (
                      <UIBadge size="xs" color="info" variant="soft">
                        <Lock className="size-2.5 mr-1" />
                        Fixed from Profile
                      </UIBadge>
                    )}
                  </div>

                  <div
                    className={cn(
                      "grid grid-cols-1 gap-3.5",
                      preview.isAdvance ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
                    )}
                  >
                    <div className="min-w-0">
                      <UIInput
                        label={preview.isAdvance ? "Advance Amount (₹) *" : "Fixed Salary Amount (₹)"}
                        type="number"
                        size="sm"
                        min="0"
                        step="0.01"
                        value={effectiveSalaryAmountValue}
                        onChange={(e) => handleAmountChange(e.target.value)}
                        placeholder={preview.isAdvance ? "e.g. 5000" : "Auto from employee profile"}
                        readOnly={!preview.isAdvance}
                        disabled={isMutating || !preview.isAdvance}
                        helperText={
                          !preview.isAdvance
                            ? "Comes directly from Employee Profile and cannot be changed here."
                            : undefined
                        }
                        error={errors.salaryAmount}
                      />
                    </div>
                    {!preview.isAdvance && (
                      <div className="min-w-0">
                        <UIInput
                          label="Salary Period Month *"
                          type="month"
                          size="sm"
                          value={payPeriodMonth}
                          onChange={(e) => {
                            clearErrorField("payPeriodMonth");
                            setPayPeriodMonth(e.target.value);
                          }}
                          disabled={isMutating}
                          error={errors.payPeriodMonth}
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <UIInput
                        label="Payment Date (IST) *"
                        type="date"
                        size="sm"
                        value={expenseDate}
                        onChange={(e) => {
                          clearErrorField("expenseDate");
                          setExpenseDate(e.target.value);
                        }}
                        disabled={isMutating}
                        error={errors.expenseDate}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="min-w-0">
                      <UIInput
                        label="Reference / Slip # (Optional)"
                        size="sm"
                        value={billReferenceNumber}
                        onChange={(e) => setBillReferenceNumber(e.target.value)}
                        placeholder="Optional voucher ref or attendance register #"
                        disabled={isMutating}
                      />
                    </div>
                    <div className="min-w-0">
                      <UIInput
                        label="Notes / Narration (Optional)"
                        size="sm"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Monthly payroll settlement"
                        disabled={isMutating}
                      />
                    </div>
                  </div>
                </div>

                {/* Warning when employee has no configured Base Salary in Record Salary mode */}
                {selectedEmployee && !preview.isAdvance && profileBaseSalary <= 0 && (
                  <div className="rounded-xl border border-warning/35 bg-warning-soft/35 p-3 text-xs text-warning flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>
                      <strong>{selectedEmployee.fullName}</strong> does not have a Base Salary set on their profile. Update Base Salary in{" "}
                      <strong>Employees &rarr; Edit Profile</strong>, or switch to{" "}
                      <strong>Issue Advance</strong>.
                    </span>
                  </div>
                )}

                {/* Step 1 Explicit Net Payout & Immutable Advance Adjustment Breakdown */}
                {selectedEmployee && !preview.isAdvance && profileBaseSalary > 0 && (
                  <div
                    className={cn(
                      "rounded-xl border p-4 space-y-3",
                      existingAdvBal > 0
                        ? "border-warning/40 bg-warning-soft/20"
                        : "border-primary/25 bg-primary-soft/15"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Scale className="size-3.5 text-primary" />
                        <span>Salary &amp; Advance Payable Calculation</span>
                      </div>
                      <UIBadge
                        size="xs"
                        color={existingAdvBal > 0 ? "warning" : "neutral"}
                        variant="soft"
                      >
                        <Lock className="size-2.5 mr-1" />
                        {existingAdvBal > 0
                          ? "Full Advance Auto-Applied (Immutable)"
                          : "No Pending Advance"}
                      </UIBadge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1.2fr] items-stretch gap-2.5">
                      <div className="rounded-lg border border-border bg-surface p-3 flex flex-col justify-between">
                        <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
                          Total Salary (Profile)
                        </div>
                        <div className="mt-1 text-base font-bold font-mono tabular-nums text-text">
                          {formatCurrency(preview.salaryAmount)}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-text-muted">
                          Fixed employee salary
                        </div>
                      </div>

                      <div className="hidden md:flex items-center justify-center text-base font-bold font-mono text-text-muted px-0.5">
                        −
                      </div>

                      <div
                        className={cn(
                          "rounded-lg border p-3 flex flex-col justify-between",
                          fixedAdvanceRecovery > 0
                            ? "border-warning/45 bg-warning-soft/45"
                            : "border-border bg-surface"
                        )}
                      >
                        <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
                          Advance Already Taken
                        </div>
                        <div
                          className={cn(
                            "mt-1 text-base font-bold font-mono tabular-nums",
                            fixedAdvanceRecovery > 0 ? "text-warning" : "text-text-muted"
                          )}
                        >
                          {fixedAdvanceRecovery > 0
                            ? `− ${formatCurrency(fixedAdvanceRecovery)}`
                            : formatCurrency(0)}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-text-muted">
                          {fixedAdvanceRecovery > 0
                            ? remainingAdvanceCarryForward > 0
                              ? `Full salary covered · ${formatCurrency(remainingAdvanceCarryForward)} adv stays`
                              : "100% pending advance deducted"
                            : "No advance balance pending"}
                        </div>
                      </div>

                      <div className="hidden md:flex items-center justify-center text-base font-bold font-mono text-primary px-0.5">
                        =
                      </div>

                      <div className="rounded-lg border-2 border-primary/50 bg-primary-soft/60 p-3 flex flex-col justify-between shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-primary">
                            You Pay Now
                          </span>
                          <UIBadge size="xs" color="primary" variant="solid">
                            Payable
                          </UIBadge>
                        </div>
                        <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-primary">
                          {formatCurrency(preview.paidNow)}
                        </div>
                        <div className="mt-0.5 text-[10.5px] font-mono text-text">
                          {formatCurrency(preview.salaryAmount)} −{" "}
                          {formatCurrency(preview.advanceRecoveredAmount)} ={" "}
                          <strong>{formatCurrency(preview.paidNow)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Info Note when same month already has a payout (non-blocking) */}
                {alreadyPaidThisMonth && (
                  <div className="rounded-xl border border-info/35 bg-info-soft/35 p-3 text-xs text-text flex items-center gap-2">
                    <AlertCircle className="size-4 text-info shrink-0" />
                    <span>
                      A salary payout already exists for{" "}
                      <strong>{formatSalaryMonthLabel(payPeriodMonth)}</strong> — submitting will record this as an additional payment for the same month.
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-end pt-1">
                  <UIButton
                    type="button"
                    size="sm"
                    variant="outline"
                    endIcon={<ArrowRight className="size-3.5" />}
                    onClick={() => setFormTab("settlement")}
                  >
                    Next: Cash Notes / Bank Transfer
                  </UIButton>
                </div>
              </div>
            ) : formTab === "settlement" ? (
              <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                {preview.netPayable <= 0.005 && preview.advanceRecoveredAmount > 0 ? (
                  <div className="rounded-xl border border-success/25 bg-success-soft p-4 text-xs text-success flex items-center gap-2.5">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      100% settled from pending Staff Advance (
                      <strong className="font-mono">
                        {formatCurrency(preview.advanceRecoveredAmount)}
                      </strong>
                      {isBusinessLevel
                        ? "). No Company Cash or Bank disbursement needed."
                        : "). No Cash Counter or Bank disbursement needed."}
                    </span>
                  </div>
                ) : (
                  <SalarySplitPaymentPicker
                    paymentSources={paymentSources}
                    sourcesError={paymentSourcesError}
                    loading={isLoadingSources}
                    isBusinessLevel={isBusinessLevel}
                    netPayable={preview.paidNow}
                    employee={selectedEmployee}
                    paymentSplitMode={paymentSplitMode}
                    onSplitModeChange={(mode) => {
                      clearErrorField("settlement");
                      setPaymentSplitMode(mode);
                      syncPaymentTargets(preview.paidNow, mode);
                    }}
                    cashPayment={cashPayment}
                    onCashPaymentChange={(nextCash) => {
                      clearErrorField("settlement");
                      setCashPayment(nextCash);
                    }}
                    bankPayment={bankPayment}
                    onBankPaymentChange={(nextBank) => {
                      clearErrorField("settlement");
                      setBankPayment(nextBank);
                    }}
                    disabled={isMutating}
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <UIButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    startIcon={<ArrowLeft className="size-3.5" />}
                    onClick={() => setFormTab("details")}
                  >
                    Back: Staff & Salary
                  </UIButton>
                  <UIButton
                    type="button"
                    size="sm"
                    variant="outline"
                    endIcon={<ArrowRight className="size-3.5" />}
                    onClick={() => setFormTab("ledger")}
                  >
                    Review Ledger Preview
                  </UIButton>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
                <div className="shrink-0">
                  <UIKeyValueList
                    title="Payout & Advance Reconciliation"
                    layout="bordered"
                    size="sm"
                    items={[
                      {
                        label: preview.isAdvance ? "Advance Amount" : "Gross Salary",
                        value: formatCurrency(preview.salaryAmount),
                        mono: true,
                      },
                      {
                        label: "Advance Adjusted",
                        value:
                          preview.advanceRecoveredAmount > 0
                            ? `-${formatCurrency(preview.advanceRecoveredAmount)}`
                            : "₹0.00",
                        mono: true,
                      },
                      {
                        label: isCompanyCashMode ? "Company Cash Share" : "Cash Counter Share",
                        value: formatCurrency(cashShare),
                        mono: true,
                      },
                      {
                        label: "Bank Account Share",
                        value: selectedBank
                          ? `${formatCurrency(bankShare)} (${selectedBank.accountName})`
                          : formatCurrency(bankShare),
                        mono: true,
                      },
                      {
                        label: "Paid Now",
                        value: formatCurrency(preview.paidNow),
                        mono: true,
                      },
                      {
                        label: "Due After Entry",
                        value: formatCurrency(preview.dueAmount),
                        mono: true,
                      },
                      {
                        label: "Post-Entry Ledger Bal.",
                        value:
                          postLedgerImpact.balanceType === "settled"
                            ? "₹0.00 Settled"
                            : `${formatCurrency(postLedgerImpact.outstandingAmount)} ${postLedgerImpact.shortTag}`,
                        mono: true,
                      },
                    ]}
                  />
                </div>

                <UIScrollableTableCard
                  className="flex-1 min-h-0"
                  header={
                    <>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Scale className="size-3.5 text-primary" />
                        <span>Auto General Ledger Double-Entry Preview</span>
                      </div>
                      {journalPreview.isBalanced && (
                        <UIBadge size="xs" color="success" variant="soft">
                          Balanced: {formatCurrency(journalPreview.totalDebit)}
                        </UIBadge>
                      )}
                    </>
                  }
                >
                  <UITableHeader sticky>
                    <UITableRow hoverable={false} className="border-b-0">
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Account</UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Code</UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">Nature</UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Debit (₹)
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Credit (₹)
                      </UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {journalPreview.lines.length === 0 ? (
                      <UITableEmpty
                        colSpan={5}
                        icon={<Scale className="size-8 text-text-muted/60" />}
                        title="Enter salary or advance amount"
                        description="Switch to Staff & Salary Details to pick an employee and enter the amount."
                      />
                    ) : (
                      journalPreview.lines.map((line, idx) => (
                        <UITableRow key={`${line.code}-${idx}`}>
                          <UITableCell className="py-2.5 px-4 text-xs font-semibold text-text">
                            {line.label}
                          </UITableCell>
                          <UITableCell mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                            {line.code}
                          </UITableCell>
                          <UITableCell className="py-2.5 px-4 text-xs">
                            <UIBadge size="xs" color="neutral" variant="outline">
                              {line.nature}
                            </UIBadge>
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-semibold text-text tabular-nums whitespace-nowrap">
                            {line.debit > 0 ? formatCurrency(line.debit) : "—"}
                          </UITableCell>
                          <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-semibold text-text tabular-nums whitespace-nowrap">
                            {line.credit > 0 ? formatCurrency(line.credit) : "—"}
                          </UITableCell>
                        </UITableRow>
                      ))
                    )}
                  </UITableBody>
                  {journalPreview.lines.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                        <td colSpan={3} className="py-2.5 px-4 text-text">
                          Total Posted Journal Lines
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-text">
                          {formatCurrency(journalPreview.totalDebit)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-text">
                          {formatCurrency(journalPreview.totalCredit)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </UIScrollableTableCard>
              </div>
            )}
          </form>
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex items-center gap-3">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isMutating}
            startIcon={<RotateCcw className="size-3.5" />}
          >
            Reset
          </UIButton>
          <span className="text-xs text-text-muted hidden xl:inline">
            * Required: Staff Member, Amount &gt; 0 &amp; matched Cash/Bank settlement.
          </span>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <UIButton variant="outline" onClick={onClose} disabled={isMutating}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            form="record-salary-dialog-form"
            variant="primary"
            isLoading={isMutating}
            loadingText={preview.isAdvance ? "Issuing..." : "Paying..."}
            disabled={isMutating || !selectedEmployee || preview.salaryAmount <= 0}
            startIcon={<Send className="size-3.5" />}
          >
            {preview.isAdvance
              ? `Issue Advance (${formatCurrency(preview.paidNow)})`
              : preview.paidNow <= 0.005
                ? `Record Salary (${formatCurrency(preview.salaryAmount)})`
                : `Record Salary (${formatCurrency(preview.paidNow)})`}
          </UIButton>
        </div>
      </UIModalFooter>
    </>
  );
};

export const RecordSalaryDialog = ({
  isOpen,
  onClose,
  onSuccess,
  initialEmployee = null,
  initialEmployeeId = "",
  initialNature = SALARY_PAYMENT_NATURE.SALARY,
  initialMonth = "",
  companyId = null,
  branchId = "",
  lockEmployee = false,
}) => {
  const { currentLevel, currentBranch } = useNavigationPipeline();
  const companyFilter = useCompanyFilter();
  const mountKey = `${currentLevel}|${extractEntityId(companyId) || extractEntityId(companyFilter?.queryCompanyId)}|${extractEntityId(branchId) || extractEntityId(currentBranch)}|${extractEntityId(initialEmployee) || initialEmployeeId || "any"}|${normalizeSalaryNatureParam(initialNature)}`;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <RecordSalaryDialogContent
          key={mountKey}
          onClose={onClose}
          onSuccess={onSuccess}
          initialEmployee={initialEmployee}
          initialEmployeeId={initialEmployeeId}
          initialNature={initialNature}
          initialMonth={initialMonth}
          companyId={companyId}
          branchId={branchId}
          lockEmployee={lockEmployee}
        />
      )}
    </UIModal>
  );
};

export default RecordSalaryDialog;
