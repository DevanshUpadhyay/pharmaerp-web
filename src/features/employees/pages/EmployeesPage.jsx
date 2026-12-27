import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { UIConfirmDialog, uiToast } from "@/components/ui";
import { ROUTES } from "@/constants";
import { useIsMobile, useCompanyFilter, useBranchFilter, usePermission } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import {
  extractEntityId,
  resolveEmployeeDialogBranchContext,
} from "../constants/employee.constant";
import useEmployees from "../hooks/useEmployees";
import { EmployeesDesktopPage } from "./desktop/EmployeesDesktopPage";
import { EmployeesMobilePage } from "./mobile/EmployeesMobilePage";
import {
  EmployeeDialog,
  EmployeeFilterModal,
  EmployeeLedgerDialog,
} from "../components";
import { RecordSalaryDialog } from "@/features/finance/salaries/components";
import { normalizeSalaryNatureParam } from "@/features/finance/salaries/constants/salary.constant";

const INITIAL_FILTERS = {
  designation: "all",
  employmentType: "all",
  hasErpAccess: "all",
  balanceType: "all",
  status: "all",
  sort: "recent",
};

const EmployeesPage = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const companyFilter = useCompanyFilter();
  const branchFilter = useBranchFilter();
  const { can } = usePermission();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    currentBranch,
    branches: companyBranches = [],
    workspaceBranches = [],
    getCompanyBranches,
    getWorkspaceBranches,
  } = useBranch();

  const {
    employees,
    summary,
    total,
    page,
    hasMore,
    linkableUsers,
    isLoading,
    isLinkableUsersLoading,
    isMutating,
    error,
    loadEmployees,
    loadEmployeeById,
    loadLinkableUsers,
    createEmployee,
    updateEmployee,
    updateEmployeeStatus,
    deleteEmployee,
  } = useEmployees();

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    mode: "create",
    employee: null,
    contextKey: "",
  });
  const [salaryDialogState, setSalaryDialogState] = useState({
    isOpen: false,
    employee: null,
    nature: "SALARY",
    contextKey: "",
  });
  const [ledgerDialogState, setLedgerDialogState] = useState({
    isOpen: false,
    employee: null,
    contextKey: "",
    refreshTick: 0,
  });
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fetchedBranchScopesRef = useRef(new Set());

  const targetCompanyId = isBusinessLevel
    ? companyFilter?.queryCompanyId || companyFilter?.activeCompanyId || null
    : null;
  const activeBranchId = extractEntityId(currentBranch);
  const activeScopeCompanyId = extractEntityId(targetCompanyId);
  const currentContextKey = `${currentLevel}|${activeBranchId}|${activeScopeCompanyId}`;
  const isDialogOpen =
    Boolean(dialogState.isOpen) && dialogState.contextKey === currentContextKey;
  const isSalaryDialogOpen =
    Boolean(salaryDialogState.isOpen) && salaryDialogState.contextKey === currentContextKey;
  const isLedgerDialogOpen =
    Boolean(ledgerDialogState.isOpen) && ledgerDialogState.contextKey === currentContextKey;

  // Debounce search query cleanly (matches Sales & Sales Return pages)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const branchContext = useMemo(
    () =>
      resolveEmployeeDialogBranchContext({
        isBusinessLevel,
        currentBranch,
        companyBranches,
        workspaceBranches,
        targetCompanyId,
        filteredBranch: branchFilter?.selectedBranch || null,
      }),
    [
      isBusinessLevel,
      currentBranch,
      companyBranches,
      workspaceBranches,
      targetCompanyId,
      branchFilter?.selectedBranch,
    ]
  );

  // Hydrate branches cleanly for whichever Business company/workspace scope is active
  useEffect(() => {
    if (!isBusinessLevel) return;
    if (branchContext.availableBranches.length > 0) return;

    const scopeKey = targetCompanyId ? String(targetCompanyId) : "__workspace__";
    if (fetchedBranchScopesRef.current.has(scopeKey)) return;
    fetchedBranchScopesRef.current.add(scopeKey);

    if (targetCompanyId) {
      getCompanyBranches(targetCompanyId).catch(() => {});
    } else {
      getWorkspaceBranches().catch(() => {});
    }
  }, [
    isBusinessLevel,
    targetCompanyId,
    branchContext.availableBranches.length,
    getCompanyBranches,
    getWorkspaceBranches,
  ]);

  // Reset in-page branch filter when switching selected company via CompanyFilterSelect
  const prevQueryCompanyIdRef = useRef(companyFilter?.queryCompanyId);
  const setSelectedFilterBranchId = branchFilter?.setSelectedBranchId;
  useEffect(() => {
    const prevId = prevQueryCompanyIdRef.current;
    const nextId = companyFilter?.queryCompanyId;
    prevQueryCompanyIdRef.current = nextId;
    if (prevId !== nextId && isBusinessLevel) {
      setSelectedFilterBranchId?.("all");
    }
  }, [companyFilter?.queryCompanyId, isBusinessLevel, setSelectedFilterBranchId]);

  const buildQuery = useCallback(
    (targetPage = 1) => ({
      page: targetPage,
      limit: 25,
      search: debouncedSearch || undefined,
      designation: filters.designation === "all" ? undefined : filters.designation,
      employmentType: filters.employmentType === "all" ? undefined : filters.employmentType,
      hasErpAccess: filters.hasErpAccess === "all" ? undefined : filters.hasErpAccess,
      balanceType: filters.balanceType === "all" ? undefined : filters.balanceType,
      status: filters.status === "all" ? undefined : filters.status,
      sort: filters.sort || "recent",
      companyId: companyFilter?.queryCompanyId,
      branchId: branchFilter?.queryBranchId,
    }),
    [debouncedSearch, filters, companyFilter?.queryCompanyId, branchFilter?.queryBranchId]
  );

  useEffect(() => {
    loadEmployees(buildQuery(1));
  }, [buildQuery, loadEmployees, currentLevel, activeBranchId, activeScopeCompanyId]);

  const handleLoadMore = useCallback(() => {
    if (isLoading || !hasMore) return;
    loadEmployees(buildQuery((page || 1) + 1));
  }, [isLoading, hasMore, page, buildQuery, loadEmployees]);

  const handleRefresh = useCallback(() => {
    loadEmployees(buildQuery(1));
  }, [buildQuery, loadEmployees]);

  const handleFilterChange = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setDebouncedSearch("");
    setFilters(INITIAL_FILTERS);
    if (isBusinessLevel) {
      branchFilter?.setSelectedBranchId("all");
    }
  }, [isBusinessLevel, branchFilter]);

  const openCreateDialog = useCallback(() => {
    setDialogState({
      isOpen: true,
      mode: "create",
      employee: null,
      contextKey: currentContextKey,
    });
  }, [currentContextKey]);

  const openViewDialog = useCallback(
    async (emp) => {
      setDialogState({
        isOpen: true,
        mode: "view",
        employee: emp,
        contextKey: currentContextKey,
      });
      try {
        const res = await loadEmployeeById(emp._id).unwrap();
        if (res) {
          setDialogState((prev) =>
            prev.isOpen &&
            prev.contextKey === currentContextKey &&
            prev.employee?._id === emp._id
              ? { ...prev, employee: res }
              : prev
          );
        }
      } catch {
        // Fallback to list snapshot
      }
    },
    [loadEmployeeById, currentContextKey]
  );

  const openEditDialog = useCallback(
    async (emp) => {
      setDialogState({
        isOpen: true,
        mode: "edit",
        employee: emp,
        contextKey: currentContextKey,
      });
      try {
        const res = await loadEmployeeById(emp._id).unwrap();
        if (res) {
          setDialogState((prev) =>
            prev.isOpen &&
            prev.contextKey === currentContextKey &&
            prev.employee?._id === emp._id
              ? { ...prev, employee: res }
              : prev
          );
        }
      } catch {
        // Fallback to list snapshot
      }
    },
    [loadEmployeeById, currentContextKey]
  );

  const handleSubmitDialog = useCallback(
    async (payload, existingEmployee) => {
      try {
        if (dialogState.mode === "edit" && existingEmployee?._id) {
          await updateEmployee(existingEmployee._id, payload);
          uiToast.success(`Updated ${payload.fullName}`);
        } else {
          await createEmployee(payload);
          uiToast.success(`Created employee ${payload.fullName}`);
        }
        setDialogState({ isOpen: false, mode: "create", employee: null });
        handleRefresh();
      } catch (err) {
        uiToast.error(typeof err === "string" ? err : err?.message || "Failed to save employee");
      }
    },
    [dialogState.mode, updateEmployee, createEmployee, handleRefresh]
  );

  const handleStatusChange = useCallback(
    async (emp, status) => {
      try {
        await updateEmployeeStatus(emp._id, { status });
        uiToast.success(`${emp.fullName} marked as ${status.replace("_", " ")}`);
        handleRefresh();
      } catch (err) {
        uiToast.error(typeof err === "string" ? err : "Failed to update employee status");
      }
    },
    [updateEmployeeStatus, handleRefresh]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget?._id) return;
    try {
      await deleteEmployee(deleteTarget._id);
      uiToast.success(`Removed ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      handleRefresh();
    } catch (err) {
      uiToast.error(typeof err === "string" ? err : "Cannot delete employee");
    }
  }, [deleteTarget, deleteEmployee, handleRefresh]);

  const handlePaySalary = useCallback(
    (emp, nature = "SALARY") => {
      setDialogState({ isOpen: false, mode: "create", employee: null, contextKey: "" });
      setSalaryDialogState({
        isOpen: true,
        employee: emp,
        nature: normalizeSalaryNatureParam(nature),
        contextKey: currentContextKey,
      });
    },
    [currentContextKey]
  );

  const handleOpenLedger = useCallback(
    (emp) => {
      setDialogState({ isOpen: false, mode: "create", employee: null, contextKey: "" });
      setLedgerDialogState((prev) => ({
        isOpen: true,
        employee: emp,
        contextKey: currentContextKey,
        refreshTick: (prev.refreshTick || 0) + 1,
      }));
    },
    [currentContextKey]
  );

  const handleOpenVoucher = useCallback(
    (voucher) => {
      setDialogState({ isOpen: false, mode: "create", employee: null });
      const target = voucher?._id
        ? `${ROUTES.SALARIES}?salaryId=${encodeURIComponent(voucher._id)}`
        : ROUTES.SALARIES;
      navigate(target);
    },
    [navigate]
  );

  const canCreate = can("employee:create");
  const canUpdate = can("employee:update");
  const canDelete = can("employee:delete") && isBusinessLevel;
  const canPaySalary = can("salary:create");

  return (
    <>
      {isMobile ? (
        <EmployeesMobilePage
          employees={employees}
          summary={summary}
          total={total}
          hasMore={hasMore}
          isLoading={isLoading}
          error={error}
          search={searchQuery}
          companyFilter={companyFilter}
          branchFilter={branchFilter}
          isBusinessLevel={isBusinessLevel}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canPaySalary={canPaySalary}
          onSearchChange={setSearchQuery}
          onOpenFilters={() => setShowFilterModal(true)}
          onLoadMore={handleLoadMore}
          onCreate={openCreateDialog}
          onView={openViewDialog}
          onEdit={openEditDialog}
          onViewLedger={handleOpenLedger}
          onPaySalary={handlePaySalary}
        />
      ) : (
        <EmployeesDesktopPage
          employees={employees}
          summary={summary}
          total={total}
          hasMore={hasMore}
          isLoading={isLoading}
          error={error}
          search={searchQuery}
          filters={filters}
          companyFilter={companyFilter}
          branchFilter={branchFilter}
          isBusinessLevel={isBusinessLevel}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          canPaySalary={canPaySalary}
          onSearchChange={setSearchQuery}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onOpenFilterModal={() => setShowFilterModal(true)}
          onLoadMore={handleLoadMore}
          onRefresh={handleRefresh}
          onCreate={openCreateDialog}
          onView={openViewDialog}
          onEdit={openEditDialog}
          onViewLedger={handleOpenLedger}
          onPaySalary={handlePaySalary}
          onStatusChange={handleStatusChange}
          onDelete={setDeleteTarget}
        />
      )}

      <EmployeeDialog
        key={currentContextKey}
        isOpen={isDialogOpen}
        onClose={() =>
          setDialogState({ isOpen: false, mode: "create", employee: null, contextKey: "" })
        }
        mode={dialogState.mode}
        employee={dialogState.employee}
        branches={branchContext.availableBranches}
        activeBranch={branchContext.activeBranch}
        isBusinessLevel={isBusinessLevel}
        linkableUsers={linkableUsers}
        isLinkableUsersLoading={isLinkableUsersLoading}
        isMutating={isMutating}
        canEdit={canUpdate}
        canPaySalary={canPaySalary}
        onLoadLinkableUsers={loadLinkableUsers}
        onSubmit={handleSubmitDialog}
        onSwitchMode={(nextMode) => setDialogState((prev) => ({ ...prev, mode: nextMode }))}
        onPaySalary={handlePaySalary}
        onViewLedger={handleOpenLedger}
        onOpenVoucher={handleOpenVoucher}
      />

      <EmployeeLedgerDialog
        key={`emp-ledger-${ledgerDialogState.refreshTick}`}
        isOpen={isLedgerDialogOpen}
        onClose={() =>
          setLedgerDialogState({ isOpen: false, employee: null, contextKey: "", refreshTick: 0 })
        }
        employee={ledgerDialogState.employee}
        canPaySalary={canPaySalary}
        onRecordSalary={(emp) => handlePaySalary(emp, "SALARY")}
        onIssueAdvance={(emp) => handlePaySalary(emp, "ADVANCE")}
        onOpenVoucher={handleOpenVoucher}
        onSuccess={handleRefresh}
      />

      <EmployeeFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        filters={filters}
        onApply={(next) => setFilters((prev) => ({ ...prev, ...next }))}
        onReset={handleClearFilters}
      />

      <RecordSalaryDialog
        isOpen={isSalaryDialogOpen}
        onClose={() =>
          setSalaryDialogState({
            isOpen: false,
            employee: null,
            nature: "SALARY",
            contextKey: "",
          })
        }
        onSuccess={() => {
          setSalaryDialogState({
            isOpen: false,
            employee: null,
            nature: "SALARY",
            contextKey: "",
          });
          setLedgerDialogState((prev) => ({
            ...prev,
            refreshTick: (prev.refreshTick || 0) + 1,
          }));
          handleRefresh();
        }}
        initialEmployee={salaryDialogState.employee}
        initialNature={salaryDialogState.nature}
        companyId={targetCompanyId}
        branchId={
          extractEntityId(salaryDialogState.employee?.branchId || salaryDialogState.employee?.branch) ||
          activeBranchId
        }
      />

      <UIConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isMutating}
        intent="danger"
        title="Delete Branch Employee?"
        description="This removes the employee from active branch payroll directories. Employees with unrecovered advances or unpaid salary dues cannot be deleted."
        itemName={deleteTarget?.fullName}
        itemDetails={deleteTarget?.employeeCode}
        confirmText="Delete Employee"
      />
    </>
  );
};

export default EmployeesPage;
