import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Banknote,
  CreditCard,
  Printer,
  Ban,
  BookOpen,
  Wallet,
  Calendar,
  Copy,
  Check,
  ShieldAlert,
  Landmark,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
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
  UIScrollableTableCard,
} from "@/components/ui";
import { formatCurrency, formatISTDate, formatISTDateTime } from "@/utils";
import { ROUTES } from "@/constants";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import {
  getDesignationLabel,
  getEmploymentTypeLabel,
  getEmployeeInitials,
} from "@/features/employees/constants/employee.constant";
import {
  SALARY_NATURE_BADGE_MAP,
  SALARY_VOUCHER_STATUS_BADGE_MAP,
  resolveSalaryDisplayStatus,
  formatSalaryMonthLabel,
} from "../constants/salary.constant";
import { printSalarySlip } from "../utils/printSalarySlip";

const resolveChannelLabel = (payment) => {
  if (!payment) return "Settlement";
  if (payment.sourceType === "CASH_COUNTER") {
    return `Cash Counter (${payment.cashPartition || "running"})`;
  }
  const bankTitle =
    payment.bankAccountSnapshot?.bankName || payment.bankAccountSnapshot?.accountName;
  const mode = payment.paymentMode || "Bank Transfer";
  return bankTitle ? `${mode} — ${bankTitle}` : mode;
};

export const SalarySlipDialog = ({
  isOpen,
  onClose,
  salary = null,
  isLoading = false,
  isMutating = false,
  canPay = false,
  canCancel = false,
  onPayDue,
  onCancel,
}) => {
  const navigate = useNavigate();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const [activeTab, setActiveTab] = useState("slip");
  const [copiedKey, setCopiedKey] = useState("");

  const navigateToLedgerAccount = (accountObj) => {
    if (!isBusinessLevel) return;
    const accId = accountObj && typeof accountObj === "object" ? accountObj._id : accountObj;
    if (!accId) return;
    const nature =
      (typeof accountObj === "object" && accountObj.accountNature) || "EXPENSE";
    const rawGroup =
      typeof accountObj === "object" ? accountObj.accountGroupId : null;
    const groupId =
      (rawGroup && typeof rawGroup === "object" ? rawGroup._id : rawGroup) || "all";
    navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(nature, groupId, accId), {
      state: {
        account: typeof accountObj === "object" ? accountObj : { _id: accId },
        backTo: ROUTES.SALARIES,
      },
    });
  };

  const sal = salary || null;
  const meta = useMemo(() => sal?.salaryMeta || {}, [sal]);
  const empObj = useMemo(
    () => (sal?.employeeId && typeof sal.employeeId === "object" ? sal.employeeId : {}),
    [sal]
  );

  const empName =
    meta.employeeNameSnapshot || empObj.fullName || sal?.payeeName || "Staff Member";
  const empCode = meta.employeeCodeSnapshot || empObj.employeeCode || "—";
  const designation = meta.designationSnapshot || empObj.designation || "";
  const employmentType = meta.employmentTypeSnapshot || empObj.employmentType || "";
  const branchName = sal?.branchId?.name || "Head Office";
  const companyName = sal?.companyId?.legalName || sal?.companyId?.name || "";
  const payPeriodRaw = meta.payPeriodMonth || sal?.periodMeta?.forMonth || "";
  const payPeriodLabel = formatSalaryMonthLabel(payPeriodRaw);
  const isAdvance =
    meta.paymentNature === "ADVANCE" || meta.paymentNature === "SALARY_ADVANCE";

  const displayStatus = resolveSalaryDisplayStatus(sal);
  const voucherStatusMeta =
    SALARY_VOUCHER_STATUS_BADGE_MAP[sal?.status] || SALARY_VOUCHER_STATUS_BADGE_MAP.POSTED;
  const natureMeta = SALARY_NATURE_BADGE_MAP[meta.paymentNature] || {
    label: "Salary",
    color: "primary",
  };

  const payments = useMemo(
    () => (Array.isArray(sal?.payments) ? sal.payments : []),
    [sal]
  );
  const jvs = useMemo(
    () => (Array.isArray(sal?.journalVouchers) ? sal.journalVouchers : []),
    [sal]
  );

  const grossSalary = Number(meta.basePay || sal?.taxableAmount || sal?.totalAmount || 0);
  const advanceRecovered = Number(meta.advanceRecoveredAmount || 0);
  const netPayable = isAdvance
    ? Number(sal?.totalAmount || sal?.paidAmount || 0)
    : Math.max(0, grossSalary - advanceRecovered);
  const paidAmount = Number(sal?.paidAmount ?? 0);
  const dueAmount = Number(sal?.dueAmount ?? 0);
  const cashPaid = Number(meta.cashAmount || 0);
  const bankPaid = Number(meta.bankAmount || 0);

  const empBankSnap = meta.employeeBankSnapshot || {};
  const hasEmpBankSnap = Boolean(
    empBankSnap.bankName ||
      empBankSnap.maskedAccountNumber ||
      empBankSnap.ifscCode ||
      empBankSnap.upiId
  );

  const canPayNow = canPay && sal?.status === "POSTED" && dueAmount > 0.005;
  const canCancelNow = canCancel && Boolean(sal) && sal.status !== "CANCELLED";

  const handleCopy = (key, value) => {
    if (!value || value === "—" || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {/* Header matching Create/View Employee Dialog proportions */}
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <UIModalTitle>
            {isAdvance ? "Staff Salary Advance Voucher" : "Employee Salary Payslip"}
          </UIModalTitle>
          {sal?.expenseNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {sal.expenseNumber}
            </span>
          )}
          <UIBadge size="xs" color={natureMeta.color} variant="soft">
            {natureMeta.label}
          </UIBadge>
          <UIBadge size="xs" color={displayStatus.color} variant="dot">
            {displayStatus.label}
          </UIBadge>
        </div>
        <UIModalDescription>
          {sal
            ? `${empName} (${empCode}) · Period ${payPeriodLabel} · ${formatISTDate(
                sal.expenseDate
              )}${companyName ? ` · ${companyName}` : ""}`
            : "Loading payslip, payment settlements, and accounting journal lines..."}
        </UIModalDescription>
      </UIModalHeader>

      {/* Main 2-Column Landscape Body */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {!sal && isLoading ? (
            <div className="space-y-3">
              <UISkeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-2 gap-2.5">
                <UISkeleton className="h-16 rounded-xl" />
                <UISkeleton className="h-16 rounded-xl" />
              </div>
              <UISkeleton className="h-24 rounded-xl" />
            </div>
          ) : !sal ? (
            <div className="rounded-2xl border border-border bg-surface p-4 text-xs text-text-muted text-center">
              Salary record unavailable.
            </div>
          ) : (
            <>
              {/* Staff Payslip Identity Card */}
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast font-bold text-base tracking-wide shadow-2xs">
                    {getEmployeeInitials(empName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug">
                      {empName}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-nowrap overflow-hidden">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {empCode}
                      </span>
                      <UIBadge
                        variant="dot"
                        size="xs"
                        color={voucherStatusMeta.color}
                        className="shrink-0"
                      >
                        {voucherStatusMeta.label}
                      </UIBadge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Role
                    </div>
                    <div className="font-semibold text-text truncate mt-0.5">
                      {getDesignationLabel(designation)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Type
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">
                      {getEmploymentTypeLabel(employmentType)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Branch
                    </div>
                    <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
                      <Building2 className="size-3 shrink-0 text-text-muted" />
                      <span className="truncate">{branchName}</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Period
                    </div>
                    <div className="font-mono font-semibold text-text truncate mt-0.5">
                      {payPeriodLabel}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-text-muted">
                      {isAdvance ? "Advance Disbursed" : "Net Disbursed"}
                    </span>
                    <span className="text-base font-bold font-mono tabular-nums text-text shrink-0">
                      {formatCurrency(paidAmount)}
                    </span>
                  </div>
                  {dueAmount > 0.005 && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px]">
                      <span className="text-error font-medium">Balance Due</span>
                      <span className="font-mono font-bold tabular-nums text-error">
                        {formatCurrency(dueAmount)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Channel Summary Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Cash Paid</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                    {formatCurrency(cashPaid)}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Bank Paid</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-info">
                    {formatCurrency(bankPaid)}
                  </div>
                </div>
              </div>

              {/* Quick Copy Details */}
              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy Details
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sal.expenseNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopy("salNo", sal.expenseNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "salNo" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{sal.expenseNumber}</strong>
                    </button>
                  )}
                  {empCode && empCode !== "—" && (
                    <button
                      type="button"
                      onClick={() => handleCopy("empCode", empCode)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "empCode" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{empCode}</strong>
                    </button>
                  )}
                  {sal.journalVoucherNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopy("jvNo", sal.journalVoucherNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "jvNo" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">
                        {sal.journalVoucherNumber}
                      </strong>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Right Detail Column — tabs pinned, tables scroll internally */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {!sal && isLoading ? (
            <div className="space-y-4">
              <UISkeleton className="h-10 w-80 rounded-xl" />
              <UISkeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UISkeleton className="h-52 rounded-xl" />
                <UISkeleton className="h-52 rounded-xl" />
              </div>
            </div>
          ) : !sal ? (
            <div className="py-16 text-center text-sm text-text-muted">
              Select a salary voucher to inspect its full payslip and accounting ledger.
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              {sal.status !== "CANCELLED" && sal.canCancel === false && sal.cancelBlockReason && (
                <div className="shrink-0 rounded-xl border border-warning/30 bg-warning-soft/60 p-3 text-xs text-warning flex items-start gap-2.5">
                  <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      Voucher Protected from Direct Cancellation
                    </div>
                    <div className="mt-0.5 text-warning/90">{sal.cancelBlockReason}</div>
                  </div>
                </div>
              )}

              <div className="shrink-0">
                <UITabs
                  activeTab={activeTab}
                  onChange={setActiveTab}
                  size="sm"
                  tabs={[
                    {
                      id: "slip",
                      label: "Payslip & Breakdown",
                      icon: <Receipt className="size-3.5" />,
                    },
                    {
                      id: "payments",
                      label: "Treasury Settlements",
                      icon: <Wallet className="size-3.5" />,
                      badge: payments.length || undefined,
                    },
                    {
                      id: "ledger",
                      label: "Journal Ledger",
                      icon: <BookOpen className="size-3.5" />,
                      badge: jvs.length || undefined,
                    },
                  ]}
                />
              </div>

              {activeTab === "slip" ? (
                <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar space-y-4 pr-0.5">
                  {/* Structured Payslip Statement Box */}
                  <div className="rounded-2xl border border-border bg-surface overflow-hidden">
                    <div className="px-4 py-3 border-b border-border bg-surface-alt/50 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Banknote className="size-3.5" />
                        {isAdvance ? "Advance Disbursement Statement" : "Earnings & Deductions"}
                      </div>
                      <span className="text-[11px] font-mono text-text-muted">
                        {payPeriodRaw ? `For ${payPeriodLabel}` : formatISTDate(sal.expenseDate)}
                      </span>
                    </div>

                    <div className="divide-y divide-border/70 text-xs">
                      {!isAdvance ? (
                        <>
                          <div className="px-4 py-3 flex items-center justify-between gap-4">
                            <div>
                              <div className="font-semibold text-text">
                                Gross Salary Earnings ({payPeriodLabel})
                              </div>
                              <div className="text-[11px] text-text-muted">
                                Booked to {sal.expenseAccountNameSnapshot || "Salaries & Wages"} (
                                <span className="font-mono">{sal.expenseAccountCodeSnapshot}</span>)
                              </div>
                            </div>
                            <span className="font-mono font-bold text-sm tabular-nums text-text">
                              {formatCurrency(grossSalary)}
                            </span>
                          </div>

                          {advanceRecovered > 0.005 && (
                            <div className="px-4 py-3 flex items-center justify-between gap-4 bg-warning-soft/15">
                              <div>
                                <div className="font-semibold text-warning">
                                  Less: Staff Salary Advance Adjusted
                                </div>
                                <div className="text-[11px] text-text-muted">
                                  Recovered from employee&apos;s outstanding advance balance
                                </div>
                              </div>
                              <span className="font-mono font-bold text-sm tabular-nums text-warning">
                                -{formatCurrency(advanceRecovered)}
                              </span>
                            </div>
                          )}

                          <div className="px-4 py-3 flex items-center justify-between gap-4 bg-surface-alt/40">
                            <span className="font-bold text-text">Net Payable Salary</span>
                            <span className="font-mono font-bold text-sm tabular-nums text-text">
                              {formatCurrency(netPayable)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="px-4 py-3 flex items-center justify-between gap-4">
                          <div>
                            <div className="font-semibold text-text">
                              Recoverable Staff Salary Advance
                            </div>
                            <div className="text-[11px] text-text-muted">
                              Added to employee&apos;s recoverable advance ledger (
                              <span className="font-mono">{sal.expenseAccountCodeSnapshot}</span>)
                            </div>
                          </div>
                          <span className="font-mono font-bold text-sm tabular-nums text-text">
                            {formatCurrency(netPayable)}
                          </span>
                        </div>
                      )}

                      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface">
                        <div className="flex flex-wrap items-center gap-3 text-[11.5px]">
                          <span className="inline-flex items-center gap-1.5 text-success font-semibold">
                            <CheckCircle2 className="size-3.5" />
                            Paid: <strong className="font-mono">{formatCurrency(paidAmount)}</strong>
                          </span>
                          {cashPaid > 0.005 && (
                            <span className="text-text-muted font-mono">
                              Cash {formatCurrency(cashPaid)}
                            </span>
                          )}
                          {bankPaid > 0.005 && (
                            <span className="text-text-muted font-mono">
                              Bank {formatCurrency(bankPaid)}
                            </span>
                          )}
                        </div>
                        {dueAmount > 0.005 && (
                          <div className="text-xs font-bold text-error font-mono tabular-nums">
                            Balance Due: {formatCurrency(dueAmount)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Two-Column Metadata Grid (matching View Employee Dialog) */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <UIKeyValueList
                      title="Staff & Posting Context"
                      layout="bordered"
                      size="sm"
                      items={[
                        { label: "Employee", value: `${empName} (${empCode})` },
                        { label: "Designation", value: getDesignationLabel(designation) },
                        { label: "Store Branch", value: branchName },
                        {
                          label: "Payment Date",
                          value: formatISTDate(sal.expenseDate),
                          icon: <Calendar className="size-3 text-text-muted" />,
                        },
                        { label: "Salary Month", value: payPeriodLabel, mono: true },
                        {
                          label: "Ledger Account",
                          value: sal?.expenseAccountId ? (
                            <button
                              type="button"
                              onClick={() => navigateToLedgerAccount(sal.expenseAccountId)}
                              className="inline-flex items-center gap-1.5 font-mono text-primary hover:underline cursor-pointer text-left"
                              title="Open full ledger history for this salary account"
                            >
                              <span>
                                {sal.expenseAccountNameSnapshot || "Salary"} (
                                {sal.expenseAccountCodeSnapshot || "—"})
                              </span>
                              <BookOpen className="size-3 shrink-0" />
                            </button>
                          ) : (
                            `${sal.expenseAccountNameSnapshot || "Salary"} (${
                              sal.expenseAccountCodeSnapshot || "—"
                            })`
                          ),
                          mono: !sal?.expenseAccountId,
                        },
                        { label: "Recorded By", value: sal.createdByName || "—" },
                        { label: "Notes", value: sal.notes || "—" },
                      ]}
                    />

                    <UIKeyValueList
                      title="Employee Payout Account Snapshot"
                      layout="bordered"
                      size="sm"
                      items={
                        hasEmpBankSnap
                          ? [
                              {
                                label: "Account Holder",
                                value: empBankSnap.accountHolderName || empName,
                              },
                              {
                                label: "Bank Name",
                                value: empBankSnap.bankName || "—",
                                icon: <Landmark className="size-3 text-text-muted" />,
                              },
                              {
                                label: "Account Number",
                                value: empBankSnap.maskedAccountNumber || "—",
                                mono: true,
                              },
                              {
                                label: "IFSC Code",
                                value: empBankSnap.ifscCode || "—",
                                mono: true,
                              },
                              { label: "UPI ID", value: empBankSnap.upiId || "—", mono: true },
                            ]
                          : [
                              {
                                label: "Employee Bank / UPI",
                                value: "No bank or UPI snapshot saved on this voucher",
                              },
                              {
                                label: "Primary Settlement Mode",
                                value:
                                  meta.paymentSplitMode ||
                                  (cashPaid > 0 && bankPaid > 0
                                    ? "SPLIT"
                                    : bankPaid > 0
                                      ? "BANK"
                                      : "CASH"),
                              },
                            ]
                      }
                    />
                  </div>
                </div>
              ) : activeTab === "payments" ? (
                <UIScrollableTableCard
                  className="flex-1 min-h-0"
                  header={
                    <>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                        <Wallet className="size-3.5 text-primary" />
                        <span>Treasury Settlement Breakdown</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-text">
                        {payments.length} settlement(s) · Total{" "}
                        {formatCurrency(
                          payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
                        )}
                      </span>
                    </>
                  }
                >
                  <UITableHeader sticky>
                    <UITableRow hoverable={false} className="border-b-0">
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Channel & Account
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Status
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px]">
                        Paid At (IST)
                      </UITableHead>
                      <UITableHead className="py-2.5 px-4 text-[10.5px] min-w-[200px]">
                        Reference & Cash Notes
                      </UITableHead>
                      <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                        Amount
                      </UITableHead>
                    </UITableRow>
                  </UITableHeader>
                  <UITableBody>
                    {payments.length === 0 ? (
                      <UITableEmpty
                        colSpan={5}
                        title="No treasury settlements recorded"
                        description="No cash counter or bank account treasury settlements recorded for this voucher."
                      />
                    ) : (
                      payments.map((p, idx) => {
                        const nonZeroDenoms =
                          p.sourceType === "CASH_COUNTER" && Array.isArray(p.denominations)
                            ? p.denominations.filter((d) => Number(d.quantity) > 0)
                            : [];
                        return (
                          <UITableRow key={p._id || idx}>
                            <UITableCell className="py-3 px-4 text-xs">
                              <div className="font-semibold text-text">
                                {resolveChannelLabel(p)}
                              </div>
                              {(p.bankAccountSnapshot?.maskedAccountNumber ||
                                p.journalVoucherNumber) && (
                                <div className="text-[11px] font-mono text-text-muted mt-0.5">
                                  {p.bankAccountSnapshot?.maskedAccountNumber
                                    ? `Acct ${p.bankAccountSnapshot.maskedAccountNumber}`
                                    : ""}
                                  {p.bankAccountSnapshot?.maskedAccountNumber &&
                                  p.journalVoucherNumber
                                    ? " · "
                                    : ""}
                                  {p.journalVoucherNumber ? `JV: ${p.journalVoucherNumber}` : ""}
                                </div>
                              )}
                            </UITableCell>
                            <UITableCell className="py-3 px-4 text-xs whitespace-nowrap">
                              <UIBadge
                                size="xs"
                                color={p.status === "CANCELLED" ? "error" : "success"}
                                variant="dot"
                              >
                                {p.status || "POSTED"}
                              </UIBadge>
                            </UITableCell>
                            <UITableCell mono className="py-3 px-4 text-xs text-text-muted whitespace-nowrap">
                              {formatISTDateTime(p.paidAt || sal.expenseDate)}
                            </UITableCell>
                            <UITableCell className="py-3 px-4 text-xs">
                              <div className="space-y-1">
                                {(p.referenceNumber || p.chequeNumber) && (
                                  <div className="font-mono text-[11px] text-text-muted">
                                    {p.referenceNumber ? `Ref: ${p.referenceNumber}` : ""}
                                    {p.referenceNumber && p.chequeNumber ? " · " : ""}
                                    {p.chequeNumber ? `Cheque #${p.chequeNumber}` : ""}
                                  </div>
                                )}
                                {nonZeroDenoms.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {nonZeroDenoms.map((d) => (
                                      <span
                                        key={d.denomination}
                                        className="px-1.5 py-0.5 rounded border border-border bg-surface-alt font-mono text-[10px] text-text"
                                      >
                                        ₹{d.denomination} × {d.quantity}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {p.note && (
                                  <div className="text-[11px] text-text-muted">Note: {p.note}</div>
                                )}
                                {!p.referenceNumber &&
                                  !p.chequeNumber &&
                                  nonZeroDenoms.length === 0 &&
                                  !p.note && <span className="text-text-muted/60">—</span>}
                              </div>
                            </UITableCell>
                            <UITableCell align="right" mono className="py-3 px-4 text-sm font-bold text-text whitespace-nowrap">
                              {formatCurrency(p.amount || 0)}
                            </UITableCell>
                          </UITableRow>
                        );
                      })
                    )}
                  </UITableBody>
                </UIScrollableTableCard>
              ) : (() => {
                const allLedgerLines = jvs.flatMap((jv) =>
                  (jv.lines || []).map((line, i) => ({ jv, line, idx: i }))
                );
                const grandTotalDr = allLedgerLines.reduce(
                  (s, item) => s + Number(item.line.debit || 0),
                  0
                );
                const grandTotalCr = allLedgerLines.reduce(
                  (s, item) => s + Number(item.line.credit || 0),
                  0
                );
                return (
                  <UIScrollableTableCard
                    className="flex-1 min-h-0"
                    header={
                      <>
                        <div className="flex items-center gap-2 min-w-0">
                          <BookOpen className="size-3.5 text-primary shrink-0" />
                          <span className="font-bold text-text truncate">
                            {jvs.length === 1
                              ? `${jvs[0].voucherNumber}${
                                  jvs[0].narration ? ` — ${jvs[0].narration}` : ""
                                }`
                              : `Linked Accounting Journal Entries (${jvs.length})`}
                          </span>
                        </div>
                        {jvs.length === 1 ? (
                          <UIBadge
                            size="xs"
                            color={jvs[0].status === "CANCELLED" ? "error" : "success"}
                            variant="dot"
                          >
                            {jvs[0].status}
                          </UIBadge>
                        ) : (
                          <span className="text-xs font-mono text-text-muted">
                            {allLedgerLines.length} line(s)
                          </span>
                        )}
                      </>
                    }
                  >
                    <UITableHeader sticky>
                      <UITableRow hoverable={false} className="border-b-0">
                        {jvs.length > 1 && (
                          <UITableHead className="py-2.5 px-4 text-[10.5px]">
                            Voucher #
                          </UITableHead>
                        )}
                        <UITableHead className="py-2.5 px-4 text-[10.5px]">
                          Ledger Account
                        </UITableHead>
                        <UITableHead align="right" className="w-32 py-2.5 px-4 text-[10.5px]">
                          Debit (₹)
                        </UITableHead>
                        <UITableHead align="right" className="w-32 py-2.5 px-4 text-[10.5px]">
                          Credit (₹)
                        </UITableHead>
                      </UITableRow>
                    </UITableHeader>
                    <UITableBody>
                      {allLedgerLines.length === 0 ? (
                        <UITableEmpty
                          colSpan={jvs.length > 1 ? 4 : 3}
                          title={
                            isLoading
                              ? "Loading double-entry journal lines..."
                              : "No linked journal vouchers found."
                          }
                          description={
                            isLoading
                              ? "Fetching journal lines from ledger..."
                              : "Posted double-entry accounting lines will appear here."
                          }
                        />
                      ) : (
                        allLedgerLines.map(({ jv, line, idx }) => {
                          const lineAcc = line.accountId;
                          const hasAccId = Boolean(
                            lineAcc && typeof lineAcc === "object" ? lineAcc._id : lineAcc
                          );
                          return (
                            <UITableRow key={`${jv._id}-${line._id || idx}`}>
                              {jvs.length > 1 && (
                                <UITableCell className="py-2.5 px-4 text-xs whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-semibold text-text">
                                      {jv.voucherNumber}
                                    </span>
                                    <UIBadge
                                      size="xs"
                                      color={jv.status === "CANCELLED" ? "error" : "success"}
                                      variant="dot"
                                    >
                                      {jv.status}
                                    </UIBadge>
                                  </div>
                                  {jv.narration && (
                                    <div className="text-[10.5px] text-text-muted truncate max-w-[200px]">
                                      {jv.narration}
                                    </div>
                                  )}
                                </UITableCell>
                              )}
                              <UITableCell className="py-2.5 px-4 text-xs">
                                {isBusinessLevel && hasAccId ? (
                                  <button
                                    type="button"
                                    onClick={() => navigateToLedgerAccount(lineAcc)}
                                    className="inline-flex items-center gap-1.5 text-left group cursor-pointer"
                                    title="View full ledger history for this account"
                                  >
                                    <span className="font-medium text-text group-hover:text-primary group-hover:underline">
                                      {lineAcc?.accountName || "Account"}
                                    </span>
                                    {lineAcc?.accountCode && (
                                      <span className="font-mono text-[10.5px] text-text-muted">
                                        ({lineAcc.accountCode})
                                      </span>
                                    )}
                                    <BookOpen className="size-3 text-primary opacity-75 group-hover:opacity-100 shrink-0" />
                                  </button>
                                ) : (
                                  <>
                                    <span className="font-medium text-text">
                                      {lineAcc?.accountName || "Account"}
                                    </span>
                                    {lineAcc?.accountCode && (
                                      <span className="ml-2 font-mono text-[10.5px] text-text-muted">
                                        ({lineAcc.accountCode})
                                      </span>
                                    )}
                                  </>
                                )}
                              </UITableCell>
                              <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text">
                                {Number(line.debit) > 0 ? formatCurrency(line.debit) : "—"}
                              </UITableCell>
                              <UITableCell align="right" mono className="py-2.5 px-4 text-xs text-text">
                                {Number(line.credit) > 0 ? formatCurrency(line.credit) : "—"}
                              </UITableCell>
                            </UITableRow>
                          );
                        })
                      )}
                    </UITableBody>
                    {allLedgerLines.length > 0 && (
                      <tfoot className="sticky bottom-0 z-10 font-semibold text-xs">
                        <tr>
                          <td
                            colSpan={jvs.length > 1 ? 2 : 1}
                            className="py-2.5 px-4 border-t border-border bg-surface-alt text-text-muted"
                          >
                            Totals
                          </td>
                          <td className="py-2.5 px-4 border-t border-border bg-surface-alt text-right font-mono tabular-nums text-text">
                            {formatCurrency(grandTotalDr)}
                          </td>
                          <td className="py-2.5 px-4 border-t border-border bg-surface-alt text-right font-mono tabular-nums text-text">
                            {formatCurrency(grandTotalCr)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </UIScrollableTableCard>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {sal && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              startIcon={<Printer className="size-3.5" />}
              onClick={() => printSalarySlip(sal)}
            >
              Print Payslip (A4)
            </UIButton>
          )}
          {canPayNow && (
            <UIButton
              type="button"
              variant="primary"
              size="sm"
              startIcon={<CreditCard className="size-3.5" />}
              disabled={isMutating}
              onClick={() => onPayDue?.(sal)}
            >
              Pay Due ({formatCurrency(dueAmount)})
            </UIButton>
          )}
          {canCancelNow && (
            <UIButton
              type="button"
              variant="outline"
              size="sm"
              className="text-error border-error/40 hover:bg-error-soft"
              startIcon={<Ban className="size-3.5" />}
              disabled={isMutating || sal?.canCancel === false}
              title={sal?.cancelBlockReason || "Cancel and reverse salary voucher"}
              onClick={() => onCancel?.(sal)}
            >
              Cancel & Reverse
            </UIButton>
          )}
        </div>

        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};

export default SalarySlipDialog;
