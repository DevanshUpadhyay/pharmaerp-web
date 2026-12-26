import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { UIConfirmDialog, uiToast } from "@/components/ui";
import { ROUTES } from "@/constants";
import { useIsMobile, useCompanyFilter } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useExpenses from "../hooks/useExpenses";
import { ExpensesDesktopPage } from "./desktop/ExpensesDesktopPage";
import { ExpensesMobilePage } from "./mobile/ExpensesMobilePage";
import {
  RecordExpenseDialog,
  ExpenseQuickViewDialog,
  PayExpenseDialog,
  CancelExpenseDialog,
  ExpenseFilterModal,
} from "../components";

const INITIAL_FILTERS = {
  search: "",
  status: "all",
  paymentStatus: "all",
  sourceType: "all",
  paymentMode: "all",
  categoryId: "all",
  startDate: "",
  endDate: "",
  gstOnly: false,
};

const ExpensesPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();
  const companyFilter = useCompanyFilter();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    expenses,
    summary,
    totalExpenses,
    page,
    hasMore,
    isLoadingList,
    categories,
    loadExpenses,
    loadCategories,
    loadExpenseById,
    deleteDraftExpense,
  } = useExpenses();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [quickViewExpense, setQuickViewExpense] = useState(null);
  const [payExpenseTarget, setPayExpenseTarget] = useState(null);
  const [cancelExpenseTarget, setCancelExpenseTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showRecordDialog, setShowRecordDialog] = useState(false);

  const urlRecordFlag =
    searchParams.get("record") === "1" ||
    searchParams.get("record") === "true" ||
    searchParams.get("create") === "1";

  const isRecordOpen = showRecordDialog || urlRecordFlag;

  const handleCloseRecordDialog = useCallback(() => {
    setShowRecordDialog(false);
    if (searchParams.has("record") || searchParams.has("create")) {
      const next = new URLSearchParams(searchParams);
      next.delete("record");
      next.delete("create");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const buildQuery = useCallback(
    (targetPage = 1, activeFilters = filters) => ({
      page: targetPage,
      limit: 25,
      search: activeFilters.search || undefined,
      status: activeFilters.status === "all" ? undefined : activeFilters.status,
      paymentStatus:
        activeFilters.paymentStatus === "all" ? undefined : activeFilters.paymentStatus,
      sourceType: activeFilters.sourceType === "all" ? undefined : activeFilters.sourceType,
      paymentMode: activeFilters.paymentMode === "all" ? undefined : activeFilters.paymentMode,
      categoryId: activeFilters.categoryId === "all" ? undefined : activeFilters.categoryId,
      startDate: activeFilters.startDate || undefined,
      endDate: activeFilters.endDate || undefined,
      gstOnly: activeFilters.gstOnly ? true : undefined,
      companyId: companyFilter?.queryCompanyId,
    }),
    [filters, companyFilter?.queryCompanyId]
  );

  useEffect(() => {
    loadExpenses(buildQuery(1, filters));
  }, [filters, companyFilter?.queryCompanyId, buildQuery, loadExpenses]);

  useEffect(() => {
    loadCategories({ all: true, includeStats: false });
  }, [companyFilter?.queryCompanyId, loadCategories]);

  const handleLoadMore = useCallback(() => {
    if (isLoadingList || !hasMore) return;
    loadExpenses(buildQuery((page || 1) + 1, filters));
  }, [isLoadingList, hasMore, page, filters, buildQuery, loadExpenses]);

  const handleRefresh = useCallback(() => {
    loadExpenses(buildQuery(1, filters));
  }, [buildQuery, filters, loadExpenses]);

  const handleQuickView = useCallback(
    async (exp) => {
      setQuickViewExpense(exp);
      try {
        const res = await loadExpenseById(exp._id);
        if (res?.payload) setQuickViewExpense(res.payload);
      } catch {
        // Keep row snapshot if detail reload fails
      }
    },
    [loadExpenseById]
  );

  const handleCancelClick = useCallback(
    async (exp) => {
      setCancelExpenseTarget(exp);
      try {
        const res = await loadExpenseById(exp._id);
        if (res?.payload) setCancelExpenseTarget(res.payload);
      } catch {
        // Ignore; backend still enforces guard on submit
      }
    },
    [loadExpenseById]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDraftExpense(deleteTarget._id);
      uiToast.success("Draft Deleted", `${deleteTarget.expenseNumber} removed.`);
      setDeleteTarget(null);
      handleRefresh();
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : err?.message);
    }
  };

  const sharedProps = {
    expenses,
    summary,
    totalExpenses,
    hasMore,
    isLoading: isLoadingList,
    filters,
    search: filters.search,
    companyFilter,
    isBusinessLevel,
    onSearchChange: (val) => setFilters((prev) => ({ ...prev, search: val })),
    onFilterChange: (k, val) => setFilters((prev) => ({ ...prev, [k]: val })),
    onClearFilters: () => setFilters(INITIAL_FILTERS),
    onOpenFilters: () => setShowFilterModal(true),
    onOpenFilterModal: () => setShowFilterModal(true),
    onLoadMore: handleLoadMore,
    onRefresh: handleRefresh,
    onCreate: () => setShowRecordDialog(true),
    onCategories: () => navigate(ROUTES.EXPENSE_CATEGORIES),
    onLedger: () => {
      if (isBusinessLevel) {
        navigate(ROUTES.LEDGER_TYPE_GROUPS("EXPENSE"));
      }
    },
    onViewAccountLedger: (exp) => {
      if (!isBusinessLevel) return;
      const acc = exp?.expenseAccountId;
      const accId = acc && typeof acc === "object" ? acc._id : acc;
      if (!accId) {
        navigate(ROUTES.LEDGER_TYPE_GROUPS("EXPENSE"));
        return;
      }
      const nature = (typeof acc === "object" && acc.accountNature) || "EXPENSE";
      const rawGroup = typeof acc === "object" ? acc.accountGroupId : null;
      const groupId =
        (rawGroup && typeof rawGroup === "object" ? rawGroup._id : rawGroup) || "all";
      navigate(ROUTES.LEDGER_ACCOUNT_ENTRIES(nature, groupId, accId), {
        state: {
          account:
            typeof acc === "object"
              ? acc
              : { _id: accId, accountName: exp.expenseAccountNameSnapshot },
          backTo: ROUTES.EXPENSES,
        },
      });
    },
    onQuickView: handleQuickView,
    onOpenDetails: (exp) => navigate(ROUTES.EXPENSE_DETAILS(exp._id)),
    onEdit: (exp) => navigate(ROUTES.EXPENSE_EDIT(exp._id)),
    onPay: (exp) => setPayExpenseTarget(exp),
    onCancel: handleCancelClick,
    onDeleteDraft: (exp) => setDeleteTarget(exp),
  };

  return (
    <>
      {isMobile ? (
        <ExpensesMobilePage {...sharedProps} />
      ) : (
        <ExpensesDesktopPage {...sharedProps} />
      )}

      <RecordExpenseDialog
        isOpen={isRecordOpen}
        onClose={handleCloseRecordDialog}
        initialCategories={categories}
        onSuccess={handleRefresh}
      />

      <ExpenseQuickViewDialog
        isOpen={Boolean(quickViewExpense)}
        onClose={() => setQuickViewExpense(null)}
        expense={quickViewExpense}
        onOpenDetails={(exp) => navigate(ROUTES.EXPENSE_DETAILS(exp._id))}
        onPay={(exp) => setPayExpenseTarget(exp)}
        onCancel={handleCancelClick}
      />

      <PayExpenseDialog
        isOpen={Boolean(payExpenseTarget)}
        onClose={() => setPayExpenseTarget(null)}
        expense={payExpenseTarget}
        isBusinessLevel={isBusinessLevel}
        onSuccess={handleRefresh}
      />

      <CancelExpenseDialog
        isOpen={Boolean(cancelExpenseTarget)}
        onClose={() => setCancelExpenseTarget(null)}
        expense={cancelExpenseTarget}
        onSuccess={handleRefresh}
      />

      <ExpenseFilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        filters={filters}
        categories={categories}
        onApply={(next) => setFilters((prev) => ({ ...prev, ...next }))}
        onReset={() => setFilters(INITIAL_FILTERS)}
      />

      <UIConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Draft Expense"
        message={`Are you sure you want to permanently delete draft ${deleteTarget?.expenseNumber || ""}?`}
        confirmLabel="Delete Draft"
        variant="danger"
      />
    </>
  );
};

export default ExpensesPage;
