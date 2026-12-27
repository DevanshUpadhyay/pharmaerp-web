import { Plus, Search, Filter, Banknote, Building2, Edit3, HandCoins, FileSpreadsheet } from "lucide-react";
import { UIButton, UIInput, UIBadge, UIInfiniteScroll, UIEmptyState } from "@/components/ui";
import { CompanyFilterSelect, BranchFilterSelect, BranchBadge } from "@/components/shared";
import { formatCurrency } from "@/utils";
import {
  EMPLOYEE_STATUS_BADGE_MAP,
  getDesignationLabel,
  getSalaryCycleShort,
  getEmployeeInitials,
  getEmployeeBalanceMeta,
} from "../../constants/employee.constant";

export const EmployeesMobilePage = ({
  employees = [],
  summary = {},
  total = 0,
  hasMore = false,
  isLoading = false,
  search = "",
  companyFilter,
  branchFilter,
  isBusinessLevel = false,
  canCreate = false,
  canUpdate = false,
  canPaySalary = false,
  onSearchChange,
  onOpenFilters,
  onLoadMore,
  onCreate,
  onView,
  onEdit,
  onViewLedger,
  onPaySalary,
}) => {
  return (
    <div className="flex flex-col gap-3 p-3 pb-20 text-text bg-bg min-h-full">
      {/* Compact 2x2 KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Active Staff</div>
          <div className="text-base font-bold font-mono text-text mt-0.5">
            {summary.activeCount || 0}{" "}
            <span className="text-[11px] font-normal text-text-muted">/ {total || 0}</span>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-2.5">
          <div className="text-[10.5px] text-text-muted">Est. Payroll / Mo</div>
          <div className="text-sm font-bold font-mono text-text mt-0.5">
            {formatCurrency(summary.estimatedMonthlyPayroll || 0)}
          </div>
        </div>
      </div>

      {/* Search + Filters + Create */}
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <UIInput
            type="text"
            size="sm"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, EMP code, mobile..."
            startIcon={<Search className="size-3.5 text-text-muted" />}
          />
        </div>
        <UIButton
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenFilters}
          startIcon={<Filter className="size-3.5" />}
        />
        {canCreate && (
          <UIButton
            type="button"
            variant="primary"
            size="sm"
            onClick={onCreate}
            startIcon={<Plus className="size-3.5" />}
          >
            Add
          </UIButton>
        )}
      </div>

      {isBusinessLevel && (
        <div className="flex flex-wrap items-center gap-2">
          <CompanyFilterSelect
            value={companyFilter?.selectedCompanyId || "all"}
            onChange={companyFilter?.setSelectedCompanyId}
            size="sm"
            className="flex-1 min-w-[140px]"
          />
          <BranchFilterSelect
            value={branchFilter?.selectedBranchId || "all"}
            onChange={branchFilter?.setSelectedBranchId}
            companyId={companyFilter?.queryCompanyId || companyFilter?.activeCompanyId}
            size="sm"
            className="flex-1 min-w-[150px]"
          />
        </div>
      )}

      {/* Mobile Staff Card List */}
      <UIInfiniteScroll onLoadMore={onLoadMore} hasMore={hasMore} isLoading={isLoading}>
        {!isLoading && employees.length === 0 ? (
          <UIEmptyState
            title={isBusinessLevel ? "No company employees" : "No branch employees"}
            description={
              isBusinessLevel
                ? "Add company or branch staff such as helpers, pharmacists, riders, or ERP counter users."
                : "Add branch staff such as helpers, cleaners, riders, or ERP counter users."
            }
            actionLabel={canCreate ? "Add Employee" : undefined}
            onAction={canCreate ? onCreate : undefined}
          />
        ) : (
          <div className="space-y-2.5">
            {employees.map((emp) => {
              const statusMeta =
                EMPLOYEE_STATUS_BADGE_MAP[emp.status] || EMPLOYEE_STATUS_BADGE_MAP.active;
              const branchLabel = emp.branch?.name || emp.branchId?.name || "";
              const balMeta = getEmployeeBalanceMeta(emp);

              return (
                <div
                  key={emp._id}
                  onClick={() => onView(emp)}
                  className="rounded-xl border border-border bg-surface p-3 space-y-2.5 active:bg-surface-alt/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-contrast text-xs font-bold">
                        {getEmployeeInitials(emp.fullName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text truncate">
                          {emp.fullName}
                        </div>
                        <div className="text-[11px] text-text-muted truncate">
                          {emp.employeeCode} · {getDesignationLabel(emp.designation)}
                        </div>
                      </div>
                    </div>
                    <UIBadge variant="dot" size="xs" color={statusMeta.variant}>
                      {statusMeta.label}
                    </UIBadge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-border/60">
                    <div className="flex items-center gap-2 text-text-muted">
                      {isBusinessLevel ? (
                        <BranchBadge branch={emp.branch} branchId={emp.branchId} />
                      ) : (
                        branchLabel && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="size-3" />
                            {branchLabel}
                          </span>
                        )
                      )}
                      <UIBadge size="xs" color={emp.hasErpAccess ? "info" : "neutral"} variant="outline">
                        {emp.hasErpAccess ? "ERP User" : "Payroll Only"}
                      </UIBadge>
                    </div>
                    <div className="font-mono font-bold text-text tabular-nums">
                      {formatCurrency(emp.salaryConfig?.baseSalary || 0)}
                      <span className="text-[10px] font-normal text-text-muted ml-0.5">
                        {getSalaryCycleShort(emp.salaryConfig?.salaryCycle)}
                      </span>
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-border/60"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      {balMeta.balanceType === "settled" ? (
                        <UIBadge size="xs" color="success" variant="soft">
                          Clear
                        </UIBadge>
                      ) : (
                        <UIBadge size="xs" color={balMeta.tone} variant="soft">
                          {formatCurrency(balMeta.outstandingAmount)} {balMeta.shortTag}
                        </UIBadge>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <UIButton
                        size="xs"
                        variant="outline"
                        startIcon={<FileSpreadsheet className="size-3" />}
                        onClick={() => onViewLedger?.(emp)}
                      >
                        Ledger
                      </UIButton>
                      {canPaySalary && emp.status !== "inactive" && emp.status !== "resigned" && (
                        <>
                          <UIButton
                            size="xs"
                            variant="outline"
                            startIcon={<HandCoins className="size-3" />}
                            onClick={() => onPaySalary(emp, "ADVANCE")}
                          >
                            Advance
                          </UIButton>
                          <UIButton
                            size="xs"
                            variant="outline"
                            startIcon={<Banknote className="size-3" />}
                            onClick={() => onPaySalary(emp, "SALARY")}
                          >
                            Salary
                          </UIButton>
                        </>
                      )}
                      {canUpdate && (
                        <UIButton
                          size="xs"
                          variant="ghost"
                          startIcon={<Edit3 className="size-3" />}
                          onClick={() => onEdit(emp)}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </UIInfiniteScroll>
    </div>
  );
};

export default EmployeesMobilePage;
