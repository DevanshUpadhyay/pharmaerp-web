import { useRef } from "react";
import {
  Users,
  UserCheck,
  Wallet,
  Search,
  SlidersHorizontal,
  RotateCcw,
  RefreshCw,
  Plus,
  Eye,
  Edit3,
  Banknote,
  HandCoins,
  Trash2,
  MoreVertical,
  Building2,
  CheckCircle2,
  PauseCircle,
  FileSpreadsheet,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UIBadge,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIInfiniteScroll,
  UITableScrollArea,
  UIDropdown,
  UIDropdownTrigger,
  UIDropdownMenu,
  UIDropdownItem,
} from "@/components/ui";
import { CompanyFilterSelect, BranchFilterSelect, BranchBadge } from "@/components/shared";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import {
  EMPLOYEE_STATUS_OPTIONS,
  EMPLOYEE_STATUS_BADGE_MAP,
  getDesignationLabel,
  getEmploymentTypeLabel,
  getSalaryCycleShort,
  getEmployeeInitials,
  getEmployeeBalanceMeta,
} from "../../constants/employee.constant";

export const EmployeesDesktopPage = ({
  employees = [],
  summary = {},
  total = 0,
  hasMore = false,
  isLoading = false,
  error = null,
  search = "",
  filters = {},
  companyFilter,
  branchFilter,
  isBusinessLevel = false,
  canCreate = false,
  canUpdate = false,
  canDelete = false,
  canPaySalary = false,
  onSearchChange,
  onFilterChange,
  onClearFilters,
  onOpenFilterModal,
  onLoadMore,
  onRefresh,
  onCreate,
  onView,
  onEdit,
  onViewLedger,
  onPaySalary,
  onStatusChange,
  onDelete,
}) => {
  const tableContainerRef = useRef(null);

  const activeAdvancedFilterCount = [
    filters.designation && filters.designation !== "all",
    filters.employmentType && filters.employmentType !== "all",
    filters.hasErpAccess && filters.hasErpAccess !== "all",
    filters.balanceType && filters.balanceType !== "all",
    filters.sort && filters.sort !== "recent",
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(
    search?.trim() ||
      (filters.status && filters.status !== "all") ||
      activeAdvancedFilterCount > 0 ||
      (isBusinessLevel && branchFilter?.selectedBranchId && branchFilter.selectedBranchId !== "all")
  );

  const statCards = [
    {
      id: "total",
      title: "Total Employees",
      value: summary.totalEmployees || 0,
      subtitle: `${summary.inactiveCount || 0} inactive staff`,
      icon: Users,
      color: "text-primary",
      bg: "bg-primary-soft border-primary/20",
    },
    {
      id: "active",
      title: "Active on Duty",
      value: summary.activeCount || 0,
      subtitle: "Eligible for active payroll",
      icon: UserCheck,
      color: "text-success",
      bg: "bg-success-soft border-success/20",
    },
    {
      id: "balanceStanding",
      title: "Staff Advances Held",
      value: formatCurrency(summary.totalAdvanceDr ?? summary.totalAdvanceHeld ?? 0),
      subtitle: "Recoverable on next salary payouts",
      icon: Wallet,
      color:
        Number(summary.totalAdvanceDr ?? summary.totalAdvanceHeld ?? 0) > 0
          ? "text-warning"
          : "text-success",
      bg:
        Number(summary.totalAdvanceDr ?? summary.totalAdvanceHeld ?? 0) > 0
          ? "bg-warning-soft border-warning/20"
          : "bg-success-soft border-success/20",
    },
    {
      id: "payroll",
      title: "Est. Monthly Payroll",
      value: formatCurrency(summary.estimatedMonthlyPayroll || 0),
      subtitle: `Payroll-only: ${summary.nonErpCount || 0} · ERP: ${summary.erpLinkedCount || 0}`,
      icon: Wallet,
      color: "text-info",
      bg: "bg-info-soft border-info/20",
    },
  ];

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── Tier 1: Compact 4-Card KPI Statistics Grid (Matches Sales Invoice & Sales Return) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.id}
              className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors"
            >
              <div
                className={cn(
                  "size-9 rounded-lg flex items-center justify-center shrink-0 border",
                  stat.bg,
                  stat.color
                )}
              >
                <Icon className="size-4.5 stroke-[1.8]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium text-text-muted truncate">
                  {stat.title}
                </div>
                <div className="text-xl sm:text-[22px] font-bold text-text leading-tight font-mono tabular-nums truncate">
                  {stat.value}
                </div>
                <div className="text-[10px] text-text-muted truncate mt-0.5">
                  {stat.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Tier 2: Single-Row Filter Toolbar (Exact size & spacing parity) ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
          <UIInput
            type="text"
            isTableSearch
            value={search || ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, EMP code, mobile, role..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={() => onSearchChange("")}
            className="w-full"
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter?.selectedCompanyId || "all"}
          onChange={companyFilter?.setSelectedCompanyId}
          size="md"
          className="w-[170px] sm:w-[190px]"
        />

        <BranchFilterSelect
          value={branchFilter?.selectedBranchId || "all"}
          onChange={branchFilter?.setSelectedBranchId}
          companyId={companyFilter?.queryCompanyId || companyFilter?.activeCompanyId}
          size="md"
          className="w-[180px] sm:w-[200px]"
        />

        <div className="w-[130px] sm:w-[145px]">
          <UISelect
            name="status"
            value={filters.status || "all"}
            onChange={(val) => onFilterChange("status", val)}
            options={EMPLOYEE_STATUS_OPTIONS}
            placeholder="All Status"
            size="md"
          />
        </div>

        <UIButton
          type="button"
          variant={activeAdvancedFilterCount > 0 ? "primary" : "secondary"}
          size="md"
          onClick={onOpenFilterModal}
          startIcon={<SlidersHorizontal className="size-4" />}
          className={cn(
            "h-10 px-3.5 shrink-0 transition-all",
            activeAdvancedFilterCount > 0 && "font-bold shadow-xs"
          )}
          title="Filter by Role, Employment Type or ERP Access"
        >
          <span>Filters</span>
          {activeAdvancedFilterCount > 0 && (
            <span className="size-5 rounded-full bg-primary-contrast/20 text-primary-contrast font-mono text-[10.5px] font-bold flex items-center justify-center shrink-0 ml-1">
              {activeAdvancedFilterCount}
            </span>
          )}
        </UIButton>

        {hasActiveFilters && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onClearFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-3 text-text-muted hover:text-text shrink-0"
            title="Reset All Filters"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <UIButton
            type="button"
            variant="secondary"
            size="md"
            disabled={isLoading}
            onClick={onRefresh}
            startIcon={
              <RefreshCw className={cn("size-4 text-primary", isLoading && "animate-spin")} />
            }
            className="h-10 px-3.5 shrink-0"
            title="Refresh Employees"
          >
            Refresh
          </UIButton>

          {canCreate && (
            <UIButton
              type="button"
              variant="primary"
              size="md"
              startIcon={<Plus className="size-4" />}
              onClick={onCreate}
              className="h-10 px-3.5 text-xs font-semibold shadow-xs shrink-0"
            >
              Add Employee
            </UIButton>
          )}
        </div>
      </div>

      {/* ── Tier 3: Constrained-Height Table with Sticky Header & Infinite Scroll ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
        <UITableScrollArea containerRef={tableContainerRef} className="divide-y divide-border/60">
          <UIInfiniteScroll
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            isLoading={isLoading && employees.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              employees.length > 0
                ? `Showing all ${total || employees.length} employee(s)`
                : null
            }
          >
            <UITable
              stickyHeader
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
              className="w-full"
            >
              <UITableHeader
                sticky
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt">
                  <UITableHead sticky className="min-w-[220px]">Employee</UITableHead>
                  {isBusinessLevel && (
                    <UITableHead sticky className="min-w-[140px]">Branch</UITableHead>
                  )}
                  <UITableHead sticky className="min-w-[165px]">Role & Type</UITableHead>
                  <UITableHead sticky className="min-w-[155px]">Contact & ERP Link</UITableHead>
                  <UITableHead sticky align="right" className="min-w-[125px]">Salary Rate</UITableHead>
                  <UITableHead sticky align="right" className="min-w-[155px]">Account Balance</UITableHead>
                  <UITableHead sticky className="min-w-[110px]">Last Paid</UITableHead>
                  <UITableHead sticky align="center" className="min-w-[100px]">Status</UITableHead>
                  <UITableHead sticky align="center" className="w-[70px]">Actions</UITableHead>
                </UITableRow>
              </UITableHeader>

              <UITableBody>
                {isLoading && employees.length === 0 ? (
                  <UITableLoading colSpan={isBusinessLevel ? 9 : 8} rows={6} />
                ) : employees.length === 0 ? (
                  <UITableEmpty
                    colSpan={isBusinessLevel ? 9 : 8}
                    title={
                      error
                        ? "Unable to load employee records"
                        : hasActiveFilters
                          ? "No matching employees found"
                          : "No employee records found"
                    }
                    description={
                      error
                        ? String(error)
                        : hasActiveFilters
                          ? "No employees match your selected filter criteria. Try clearing filters."
                          : isBusinessLevel
                            ? "Add company or branch staff such as helpers, pharmacists, delivery riders, or link ERP user accounts."
                            : "Add branch staff such as helpers, cleaners, delivery riders, or link ERP pharmacists and cashiers."
                    }
                    action={
                      hasActiveFilters ? (
                        <UIButton variant="secondary" size="sm" onClick={onClearFilters}>
                          Clear Filters
                        </UIButton>
                      ) : canCreate ? (
                        <UIButton
                          variant="primary"
                          size="sm"
                          startIcon={<Plus className="size-4" />}
                          onClick={onCreate}
                        >
                          Add Employee
                        </UIButton>
                      ) : undefined
                    }
                  />
                ) : (
                  employees.map((emp) => {
                    const statusMeta =
                      EMPLOYEE_STATUS_BADGE_MAP[emp.status] || EMPLOYEE_STATUS_BADGE_MAP.active;
                    const branchLabel = emp.branch?.name || emp.branchId?.name || "";
                    const balMeta = getEmployeeBalanceMeta(emp);

                    return (
                      <UITableRow
                        key={emp._id}
                        className="hover:bg-surface-hover/70 cursor-pointer transition-colors"
                        onClick={() => onView(emp)}
                      >
                        <UITableCell className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-contrast text-[11px] font-bold">
                              {getEmployeeInitials(emp.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-text text-xs truncate max-w-[220px]">
                                {emp.fullName}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10.5px] text-text-muted truncate">
                                <span className="font-mono font-semibold text-text-muted">
                                  {emp.employeeCode}
                                </span>
                                {!isBusinessLevel && branchLabel && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-0.5 truncate">
                                      <Building2 className="size-2.5 shrink-0" />
                                      {branchLabel}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </UITableCell>

                        {isBusinessLevel && (
                          <UITableCell className="py-2.5 px-3 whitespace-nowrap">
                            <BranchBadge branch={emp.branch} branchId={emp.branchId} />
                          </UITableCell>
                        )}

                        <UITableCell className="py-2.5 px-3">
                          <div className="font-medium text-text text-xs truncate">
                            {getDesignationLabel(emp.designation)}
                          </div>
                          <div className="text-[10.5px] text-text-muted truncate">
                            {getEmploymentTypeLabel(emp.employmentType)}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3">
                          <div className="font-mono text-xs text-text truncate">
                            {emp.phone || "No mobile"}
                          </div>
                          <div className="mt-0.5">
                            {emp.hasErpAccess ? (
                              <UIBadge size="xs" color="info" variant="soft">
                                ERP Linked
                              </UIBadge>
                            ) : (
                              <UIBadge size="xs" color="neutral" variant="outline">
                                Payroll Only
                              </UIBadge>
                            )}
                          </div>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-right font-mono font-bold text-xs text-text tabular-nums whitespace-nowrap">
                          {formatCurrency(emp.salaryConfig?.baseSalary || 0)}
                          <span className="text-[10px] font-normal text-text-muted ml-0.5">
                            {getSalaryCycleShort(emp.salaryConfig?.salaryCycle)}
                          </span>
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-right whitespace-nowrap">
                          {balMeta.balanceType === "settled" ? (
                            <UIBadge size="xs" color="success" variant="soft">
                              Clear
                            </UIBadge>
                          ) : (
                            <div className="inline-flex flex-col items-end">
                              <div className="inline-flex items-center gap-1 font-mono font-bold text-xs tabular-nums">
                                <span
                                  className={
                                    balMeta.balanceType === "cr" ? "text-error" : "text-warning"
                                  }
                                >
                                  {formatCurrency(balMeta.outstandingAmount)}
                                </span>
                                <UIBadge size="xs" color={balMeta.tone} variant="soft">
                                  {balMeta.shortTag}
                                </UIBadge>
                              </div>
                              <span className="text-[10px] text-text-muted">
                                {balMeta.balanceType === "dr" && balMeta.configuredSalary > 0
                                  ? `Left of salary: ${formatCurrency(balMeta.remainingOfSalary)}`
                                  : balMeta.roleLabel}
                              </span>
                            </div>
                          )}
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 whitespace-nowrap text-xs text-text-muted">
                          {emp.lastSalaryPeriodMonth ||
                            (emp.lastSalaryPaidAt ? formatISTDate(emp.lastSalaryPaidAt) : "—")}
                        </UITableCell>

                        <UITableCell className="py-2.5 px-3 text-center">
                          <UIBadge variant="dot" size="xs" color={statusMeta.variant}>
                            {statusMeta.label}
                          </UIBadge>
                        </UITableCell>

                        <UITableCell
                          className="py-2.5 px-3 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <UIDropdown>
                            <UIDropdownTrigger asChild>
                              <button
                                type="button"
                                className="p-1.5 rounded-lg hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer"
                                title="Actions"
                              >
                                <MoreVertical className="size-4" />
                              </button>
                            </UIDropdownTrigger>
                            <UIDropdownMenu align="right">
                              <UIDropdownItem
                                icon={<Eye className="size-3.5" />}
                                onClick={() => onView(emp)}
                              >
                                View Profile
                              </UIDropdownItem>

                              <UIDropdownItem
                                icon={<FileSpreadsheet className="size-3.5 text-primary" />}
                                onClick={() => onViewLedger?.(emp)}
                              >
                                Account Ledger
                              </UIDropdownItem>

                              {canUpdate && (
                                <UIDropdownItem
                                  icon={<Edit3 className="size-3.5" />}
                                  onClick={() => onEdit(emp)}
                                >
                                  Edit Profile
                                </UIDropdownItem>
                              )}

                              {canPaySalary && emp.status !== "inactive" && emp.status !== "resigned" && (
                                <>
                                  <UIDropdownItem
                                    icon={<Banknote className="size-3.5" />}
                                    onClick={() => onPaySalary(emp, "SALARY")}
                                  >
                                    Record Salary
                                  </UIDropdownItem>
                                  <UIDropdownItem
                                    icon={<HandCoins className="size-3.5" />}
                                    onClick={() => onPaySalary(emp, "ADVANCE")}
                                  >
                                    Issue Advance
                                  </UIDropdownItem>
                                </>
                              )}

                              {canUpdate && emp.status !== "active" && (
                                <UIDropdownItem
                                  icon={<CheckCircle2 className="size-3.5 text-success" />}
                                  onClick={() => onStatusChange(emp, "active")}
                                >
                                  Mark Active
                                </UIDropdownItem>
                              )}

                              {canUpdate && emp.status === "active" && (
                                <UIDropdownItem
                                  icon={<PauseCircle className="size-3.5 text-warning" />}
                                  onClick={() => onStatusChange(emp, "inactive")}
                                >
                                  Mark Inactive
                                </UIDropdownItem>
                              )}

                              {canDelete && (
                                <UIDropdownItem
                                  icon={<Trash2 className="size-3.5 text-error" />}
                                  className="text-error"
                                  onClick={() => onDelete(emp)}
                                >
                                  Delete Employee
                                </UIDropdownItem>
                              )}
                            </UIDropdownMenu>
                          </UIDropdown>
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UITable>
          </UIInfiniteScroll>
        </UITableScrollArea>
      </div>
    </div>
  );
};

export default EmployeesDesktopPage;
