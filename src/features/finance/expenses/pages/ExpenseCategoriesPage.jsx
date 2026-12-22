import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Tag,
  Store,
  CheckCircle2,
  Receipt,
  Search,
  Plus,
  Edit3,
  Trash2,
  ArrowLeft,
  RefreshCw,
  BookOpen,
} from "lucide-react";
import {
  UIButton,
  UIInput,
  UISelect,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UITableScrollArea,
  UIInfiniteScroll,
  UIConfirmDialog,
  uiToast,
} from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import { cn } from "@/lib/utils";
import useExpenses from "../hooks/useExpenses";
import { EXPENSE_CATEGORY_KIND_OPTIONS } from "../constants/expense.constant";
import { ExpenseCategoryIcon, ExpenseCategoryDialog } from "../components";

const KIND_FILTER_OPTIONS = [
  { value: "all", label: "All Kinds" },
  ...EXPENSE_CATEGORY_KIND_OPTIONS,
];

export const ExpenseCategoriesPage = () => {
  const navigate = useNavigate();
  const tableContainerRef = useRef(null);
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    categories,
    totalCategories,
    categoriesPage,
    categoriesHasMore,
    isLoadingCategories,
    loadCategories,
    deleteCategory,
  } = useExpenses();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryKind, setCategoryKind] = useState("all");
  const [dialogCategory, setDialogCategory] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadPage = (page = 1) =>
    loadCategories({
      page,
      limit: 50,
      search: search || undefined,
      status: status === "all" ? undefined : status,
      categoryKind: categoryKind === "all" ? undefined : categoryKind,
      includeStats: true,
    });

  useEffect(() => {
    loadPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, categoryKind]);

  const activeCount = categories.filter((c) => c.status === "active").length;
  const storeAllowedCount = categories.filter((c) => c.isStoreAllowed).length;
  const totalSpend = categories.reduce((s, c) => s + (Number(c.totalSpent) || 0), 0);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget._id);
      uiToast.success("Category Deleted", `${deleteTarget.categoryName} removed.`);
      setDeleteTarget(null);
      loadPage(1);
    } catch (err) {
      uiToast.error("Delete Failed", typeof err === "string" ? err : err?.message);
    }
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text overflow-hidden">
      {/* Tier 1: 4-Card KPI Grid */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-primary-soft border border-primary/20 text-primary flex items-center justify-center shrink-0">
            <Tag className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Total Categories</div>
            <div className="text-xl font-bold font-mono text-text">{totalCategories || categories.length}</div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-success-soft border border-success/20 text-success flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Active</div>
            <div className="text-xl font-bold font-mono text-text">{activeCount}</div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-info-soft border border-info/20 text-info flex items-center justify-center shrink-0">
            <Store className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Store Allowed</div>
            <div className="text-xl font-bold font-mono text-text">{storeAllowedCount}</div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-warning-soft border border-warning/20 text-warning flex items-center justify-center shrink-0">
            <Receipt className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Cumulative Spend</div>
            <div className="text-lg sm:text-xl font-bold font-mono text-text truncate">
              {formatCurrency(totalSpend)}
            </div>
          </div>
        </div>
      </div>

      {/* Tier 2: Single-Row Toolbar */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <UIButton
          variant="outline"
          size="md"
          startIcon={<ArrowLeft className="size-3.5" />}
          onClick={() => navigate(ROUTES.EXPENSES)}
        >
          Expenses
        </UIButton>

        <div className="flex-1 min-w-[220px]">
          <UIInput
            isTableSearch
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search category name or code..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            isClearable
            onClear={() => setSearch("")}
          />
        </div>

        <div className="w-[165px]">
          <UISelect
            value={categoryKind}
            onChange={setCategoryKind}
            options={KIND_FILTER_OPTIONS}
            size="md"
          />
        </div>

        <div className="w-[130px]">
          <UISelect
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All Status" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
            size="md"
          />
        </div>

        <UIButton
          variant="outline"
          size="md"
          startIcon={<RefreshCw className={cn("size-3.5", isLoadingCategories && "animate-spin")} />}
          onClick={() => loadPage(1)}
        />

        {isBusinessLevel && (
          <UIButton
            size="md"
            startIcon={<Plus className="size-4" />}
            onClick={() => {
              setDialogCategory(null);
              setShowDialog(true);
            }}
          >
            New Category
          </UIButton>
        )}
      </div>

      {/* Tier 3: Scrollable Table */}
      <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden flex flex-col shadow-2xs">
        <UITableScrollArea containerRef={tableContainerRef}>
          <UIInfiniteScroll
            onLoadMore={() => {
              if (!isLoadingCategories && categoriesHasMore) loadPage((categoriesPage || 1) + 1);
            }}
            hasMore={categoriesHasMore}
            isLoading={isLoadingCategories && categories.length > 0}
            rootRef={tableContainerRef}
            endMessage={categories.length > 0 ? `Showing all ${categories.length} category(ies)` : null}
          >
            <UITable stickyHeader className="w-full text-xs">
              <UITableHeader>
                <UITableRow>
                  <UITableHead>Category</UITableHead>
                  <UITableHead className="w-[130px]">Code</UITableHead>
                  <UITableHead className="w-[110px]">Kind</UITableHead>
                  <UITableHead>Linked GL Account</UITableHead>
                  <UITableHead className="w-[90px] text-center">Store</UITableHead>
                  <UITableHead className="w-[80px] text-center">GST</UITableHead>
                  <UITableHead className="w-[80px] text-right">Entries</UITableHead>
                  <UITableHead className="w-[125px] text-right">Total Spend</UITableHead>
                  <UITableHead className="w-[85px] text-center">Status</UITableHead>
                  {isBusinessLevel && <UITableHead className="w-[90px] text-center">Actions</UITableHead>}
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {isLoadingCategories && categories.length === 0 ? (
                  <UITableLoading colSpan={isBusinessLevel ? 10 : 9} rows={8} />
                ) : categories.length === 0 ? (
                  <UITableEmpty
                    colSpan={isBusinessLevel ? 10 : 9}
                    title="No expense categories found"
                    description="Create categories to organize rent, salaries, electricity, and daily store expenses."
                  />
                ) : (
                  categories.map((cat) => (
                    <UITableRow key={cat._id} className="hover:bg-surface-alt/50">
                      <UITableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="size-7 rounded-lg bg-primary-soft border border-primary/20 flex items-center justify-center text-primary shrink-0">
                            <ExpenseCategoryIcon iconKey={cat.iconKey} className="size-3.5" />
                          </span>
                          <div>
                            <div className="font-semibold text-text">{cat.categoryName}</div>
                            {cat.description && (
                              <div className="text-[10.5px] text-text-muted truncate max-w-[240px]">
                                {cat.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </UITableCell>
                      <UITableCell className="font-mono text-text-muted">
                        {cat.categoryCode}
                      </UITableCell>
                      <UITableCell className="text-text-muted">{cat.categoryKind}</UITableCell>
                      <UITableCell>
                        {cat.ledgerAccountId?._id ? (
                          isBusinessLevel ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  ROUTES.LEDGER_ACCOUNT_ENTRIES(
                                    cat.ledgerAccountId.accountNature || "EXPENSE",
                                    cat.ledgerAccountId.accountGroupId || "all",
                                    cat.ledgerAccountId._id
                                  )
                                )
                              }
                              className="w-full flex items-center justify-between gap-2 text-left min-w-0 group cursor-pointer"
                              title="Open Full Account Statement in General Ledger"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-text group-hover:text-primary group-hover:underline truncate">
                                  {cat.ledgerAccountId.accountName || "—"}
                                </div>
                                <div className="text-[10px] font-mono text-text-muted">
                                  {cat.ledgerAccountId.accountCode || ""}
                                </div>
                              </div>
                              <BookOpen className="size-3.5 text-text-muted group-hover:text-primary shrink-0" />
                            </button>
                          ) : (
                            <div className="min-w-0">
                              <div className="font-medium text-text truncate">
                                {cat.ledgerAccountId.accountName || "—"}
                              </div>
                              <div className="text-[10px] font-mono text-text-muted">
                                {cat.ledgerAccountId.accountCode || ""}
                              </div>
                            </div>
                          )
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </UITableCell>
                      <UITableCell className="text-center">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                            cat.isStoreAllowed
                              ? "bg-success-soft text-success border-success/20"
                              : "bg-surface-alt text-text-muted border-border"
                          )}
                        >
                          {cat.isStoreAllowed ? "Yes" : "HQ"}
                        </span>
                      </UITableCell>
                      <UITableCell className="text-center text-text-muted">
                        {cat.isGstEligible ? "Yes" : "—"}
                      </UITableCell>
                      <UITableCell className="text-right font-mono tabular-nums">
                        {cat.entryCount ?? cat.expenseCount ?? 0}
                      </UITableCell>
                      <UITableCell className="text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(cat.totalSpent || 0)}
                      </UITableCell>
                      <UITableCell className="text-center">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                            cat.status === "active"
                              ? "bg-success-soft text-success border-success/20"
                              : "bg-error-soft text-error border-error/20"
                          )}
                        >
                          {cat.status}
                        </span>
                      </UITableCell>
                      {isBusinessLevel && (
                        <UITableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDialogCategory(cat);
                                setShowDialog(true);
                              }}
                              className="p-1.5 rounded-lg hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="size-3.5" />
                            </button>
                            {!cat.isSystemCategory && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(cat)}
                                className="p-1.5 rounded-lg hover:bg-error-soft text-error cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </UITableCell>
                      )}
                    </UITableRow>
                  ))
                )}
              </UITableBody>
            </UITable>
          </UIInfiniteScroll>
        </UITableScrollArea>
      </div>

      <ExpenseCategoryDialog
        isOpen={showDialog}
        onClose={() => setShowDialog(false)}
        category={dialogCategory}
        onSuccess={() => loadPage(1)}
      />

      <UIConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense Category"
        message={`Delete category '${deleteTarget?.categoryName || ""}'? Categories used by existing expenses cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
};

export default ExpenseCategoriesPage;
