import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useIsMobile, useCompanyFilter, useBranchFilter, usePermission } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import { CancelExpenseDialog } from "../../expenses/components";
import {
  getDefaultSalaryMonthIST,
  getSalaryMonthFilterOptions,
  normalizeSalaryNatureParam,
} from "../constants/salary.constant";
import { RecordSalaryDialog, SalarySlipDialog } from "../components";
import { EmployeeLedgerDialog } from "@/features/employees/components";
import useSalaries from "../hooks/useSalaries";
import { SalariesDesktopPage } from "./desktop/SalariesDesktopPage";
import { SalariesMobilePage } from "./mobile/SalariesMobilePage";

const createInitialFilters = (defaultMonth) => ({
  month: defaultMonth,
  paymentNature: "all",
  paymentStatus: "all",
  status: "all",
  sort: "date_desc",
});

const SalariesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const companyFilter = useCompanyFilter();
  const branchFilter = useBranchFilter();
  const { can } = usePermission();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    salaries,
    summary,
    total,
    page,
    hasMore,
    isLoading,
    isMutating,
    error,
    loadSalaries,
    loadSalaryById,
    cancelSalary,
  } = useSalaries();

  const defaultMonth = useMemo(() => getDefaultSalaryMonthIST(), []);
  const monthOptions = useMemo(
    () =>
      getSalaryMonthFilterOptions({
        currentMonth: defaultMonth,
        existingSalaries: salaries,
      }),
    [defaultMonth, salaries]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(() => createInitialFilters(defaultMonth));
  const [slipTarget, setSlipTarget] = useState(null);
  const [isSlipLoading, setIsSlipLoading] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [recordDialogState, setRecordDialogState] = useState({
    isOpen: false,
    employeeId: "",
    nature: "SALARY",
    month: "",
  });
  const [ledgerTarget, setLedgerTarget] = useState({
    isOpen: false,
    employee: null,
    employeeId: null,
    refreshTick: 0,
  });

  const urlSalaryId = searchParams.get("salaryId") || "";
  const urlRecordFlag =
    searchParams.get("record") === "1" || searchParams.get("record") === "true";
  const urlEmployeeId = searchParams.get("employeeId") || "";
  const urlNature = searchParams.get("nature") || "";
  const urlMonth = searchParams.get("month") || "";

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const buildQuery = useCallback(
    (targetPage = 1) => ({
      page: targetPage,
      limit: 25,
      search: debouncedSearch || undefined,
      month: filters.month && filters.month !== "all" ? filters.month : undefined,
      paymentNature: filters.paymentNature === "all" ? undefined : filters.paymentNature,
      paymentStatus: filters.paymentStatus === "all" ? undefined : filters.paymentStatus,
      status: filters.status === "all" ? undefined : filters.status,
      sort: filters.sort || "date_desc",
      companyId: companyFilter?.queryCompanyId,
      branchId: branchFilter?.queryBranchId,
    }),
    [debouncedSearch, filters, companyFilter?.queryCompanyId, branchFilter?.queryBranchId]
  );

  useEffect(() => {
    loadSalaries(buildQuery(1));
  }, [buildQuery, loadSalaries]);

  useEffect(() => {
    if (!urlSalaryId) return;
    let active = true;
    loadSalaryById(urlSalaryId)
      .unwrap()
      .then((detailed) => {
        if (active && detailed) {
          setSlipTarget(detailed);
        }
      })
      .catch(() => {
        if (active) {
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.delete("salaryId");
              return next;
            },
            { replace: true }
          );
        }
      });
    return () => {
      active = false;
    };
  }, [urlSalaryId, loadSalaryById, setSearchParams]);

  const handleLoadMore = useCallback(() => {
    if (isLoading || !hasMore) return;
    loadSalaries(buildQuery((page || 1) + 1));
  }, [isLoading, hasMore, page, buildQuery, loadSalaries]);

  const handleRefresh = useCallback(() => {
    loadSalaries(buildQuery(1));
  }, [buildQuery, loadSalaries]);

  const handleFilterChange = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setDebouncedSearch("");
    setFilters(createInitialFilters(defaultMonth));
    if (isBusinessLevel) {
      branchFilter?.setSelectedBranchId("all");
    }
  }, [defaultMonth, isBusinessLevel, branchFilter]);

  const handleOpenCancel = useCallback(
    async (sal) => {
      try {
        const detailed = await loadSalaryById(sal._id).unwrap();
        setCancelTarget(detailed || sal);
      } catch {
        setCancelTarget(sal);
      }
    },
    [loadSalaryById]
  );

  const handleViewDetails = useCallback(
    async (sal) => {
      if (!sal?._id) return;
      setSlipTarget(sal);
      setIsSlipLoading(true);
      try {
        const detailed = await loadSalaryById(sal._id).unwrap();
        if (detailed) setSlipTarget(detailed);
      } catch {
        // Keep summary row object if detail fetch fails
      } finally {
        setIsSlipLoading(false);
      }
    },
    [loadSalaryById]
  );

  const handleCloseSlip = useCallback(() => {
    setSlipTarget(null);
    setIsSlipLoading(false);
    if (urlSalaryId) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("salaryId");
          return next;
        },
        { replace: true }
      );
    }
  }, [urlSalaryId, setSearchParams]);

  const isSlipOpen = Boolean(slipTarget || urlSalaryId);
  const effectiveSlipLoading =
    isSlipLoading || Boolean(urlSalaryId && (!slipTarget || slipTarget._id !== urlSalaryId));
  const activeSlipSalary = urlSalaryId
    ? slipTarget?._id === urlSalaryId
      ? slipTarget
      : null
    : slipTarget;

  const clearRecordUrlParams = useCallback(() => {
    if (!urlRecordFlag && !urlEmployeeId && !urlNature && !urlMonth) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("record");
        next.delete("employeeId");
        next.delete("nature");
        next.delete("month");
        return next;
      },
      { replace: true }
    );
  }, [urlRecordFlag, urlEmployeeId, urlNature, urlMonth, setSearchParams]);

  const handleOpenRecordDialog = useCallback(() => {
    setRecordDialogState({
      isOpen: true,
      employeeId: "",
      nature: "SALARY",
      month:
        filters.month && filters.month !== "all"
          ? filters.month
          : defaultMonth,
    });
  }, [filters.month, defaultMonth]);

  const handleCloseRecordDialog = useCallback(() => {
    setRecordDialogState({
      isOpen: false,
      employeeId: "",
      nature: "SALARY",
      month: "",
    });
    clearRecordUrlParams();
  }, [clearRecordUrlParams]);

  const handleRecordSuccess = useCallback(() => {
    handleCloseRecordDialog();
    setLedgerTarget((prev) => ({ ...prev, refreshTick: (prev.refreshTick || 0) + 1 }));
    handleRefresh();
  }, [handleCloseRecordDialog, handleRefresh]);

  const handleViewEmployeeLedger = useCallback((salaryOrEmp) => {
    const empObj =
      salaryOrEmp?.employeeId && typeof salaryOrEmp.employeeId === "object"
        ? salaryOrEmp.employeeId
        : salaryOrEmp?.fullName
          ? salaryOrEmp
          : null;
    const empId = empObj?._id || salaryOrEmp?.employeeId || salaryOrEmp?._id || null;
    if (!empId) return;
    setSlipTarget(null);
    setLedgerTarget((prev) => ({
      isOpen: true,
      employee: empObj,
      employeeId: empId,
      refreshTick: (prev.refreshTick || 0) + 1,
    }));
  }, []);

  const isRecordOpen = Boolean(recordDialogState.isOpen || urlRecordFlag);
  const activeRecordEmployeeId = recordDialogState.employeeId || urlEmployeeId;
  const activeRecordNature = normalizeSalaryNatureParam(
    recordDialogState.nature || urlNature
  );
  const activeRecordMonth =
    recordDialogState.month || urlMonth || (filters.month !== "all" ? filters.month : defaultMonth);

  const canCreate = can("salary:create");
  const canPay = can("salary:update") || can("salary:create");
  const canCancel = can("salary:delete") || can("salary:update");

  return (
    <>
      {isMobile ? (
        <SalariesMobilePage
          salaries={salaries}
          summary={summary}
          hasMore={hasMore}
          isLoading={isLoading}
          search={searchQuery}
          month={filters.month}
          defaultMonth={defaultMonth}
          monthOptions={monthOptions}
          canCreate={canCreate}
          onSearchChange={setSearchQuery}
          onMonthChange={(val) => handleFilterChange("month", val)}
          onLoadMore={handleLoadMore}
          onCreate={handleOpenRecordDialog}
          onViewDetails={handleViewDetails}
          onViewEmployeeLedger={handleViewEmployeeLedger}
        />
      ) : (
        <SalariesDesktopPage
          salaries={salaries}
          summary={summary}
          total={total}
          hasMore={hasMore}
          isLoading={isLoading}
          error={error}
          search={searchQuery}
          filters={filters}
          defaultMonth={defaultMonth}
          monthOptions={monthOptions}
          companyFilter={companyFilter}
          branchFilter={branchFilter}
          isBusinessLevel={isBusinessLevel}
          canCreate={canCreate}
          canCancel={canCancel}
          onSearchChange={setSearchQuery}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onLoadMore={handleLoadMore}
          onRefresh={handleRefresh}
          onCreate={handleOpenRecordDialog}
          onViewDetails={handleViewDetails}
          onCancel={handleOpenCancel}
          onViewEmployeeLedger={handleViewEmployeeLedger}
        />
      )}

      <RecordSalaryDialog
        isOpen={isRecordOpen}
        onClose={handleCloseRecordDialog}
        onSuccess={handleRecordSuccess}
        initialEmployeeId={activeRecordEmployeeId}
        initialNature={activeRecordNature}
        initialMonth={activeRecordMonth}
        companyId={companyFilter?.queryCompanyId}
        branchId={branchFilter?.queryBranchId}
      />

      <SalarySlipDialog
        key={activeSlipSalary?._id || urlSalaryId || "salary-slip"}
        isOpen={isSlipOpen}
        onClose={handleCloseSlip}
        salary={activeSlipSalary}
        isLoading={effectiveSlipLoading}
        isMutating={isMutating}
        canCancel={canCancel}
        onCancel={handleOpenCancel}
        onViewEmployeeLedger={handleViewEmployeeLedger}
      />

      <EmployeeLedgerDialog
        key={`sal-emp-ledger-${ledgerTarget.refreshTick}`}
        isOpen={ledgerTarget.isOpen}
        onClose={() =>
          setLedgerTarget({ isOpen: false, employee: null, employeeId: null, refreshTick: 0 })
        }
        employee={ledgerTarget.employee}
        employeeId={ledgerTarget.employeeId}
        canPaySalary={canPay}
        onRecordSalary={(emp) => {
          setLedgerTarget((prev) => ({ ...prev, isOpen: false }));
          setRecordDialogState({
            isOpen: true,
            employeeId: emp?._id || "",
            nature: "SALARY",
            month: defaultMonth,
          });
        }}
        onIssueAdvance={(emp) => {
          setLedgerTarget((prev) => ({ ...prev, isOpen: false }));
          setRecordDialogState({
            isOpen: true,
            employeeId: emp?._id || "",
            nature: "ADVANCE",
            month: defaultMonth,
          });
        }}
        onOpenVoucher={(voucher) => {
          setLedgerTarget((prev) => ({ ...prev, isOpen: false }));
          if (voucher?._id) handleViewDetails(voucher);
        }}
        onSuccess={handleRefresh}
      />

      <CancelExpenseDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        expense={cancelTarget}
        modalTitle={cancelTarget ? `Cancel Salary Voucher — ${cancelTarget.expenseNumber}` : undefined}
        onCancelSubmit={cancelSalary}
        isSubmittingExternal={isMutating}
        onSuccess={async () => {
          const cancelledId = cancelTarget?._id;
          setCancelTarget(null);
          handleRefresh();
          if (cancelledId && slipTarget?._id === cancelledId) {
            try {
              const updated = await loadSalaryById(cancelledId).unwrap();
              if (updated) setSlipTarget(updated);
            } catch {
              // Refresh failed silently
            }
          }
        }}
      />
    </>
  );
};

export default SalariesPage;
