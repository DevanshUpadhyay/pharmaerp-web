import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  TrendingUp,
  RotateCcw,
  FileText,
  Search,
  Download,
  Printer,
  RefreshCw,
  ExternalLink,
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
} from "@/components/ui";
import { CompanyFilterSelect } from "@/components/shared";
import { ROUTES } from "@/constants";
import { formatCurrency, formatISTDate } from "@/utils";
import { useCompanyFilter } from "@/hooks";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import { exportReportToCsv } from "@/features/reports/utils/reportExportUtils";
import { cn } from "@/lib/utils";
import useExpenses from "../hooks/useExpenses";
import { printExpenseLedgerReport } from "../utils/printExpenseVoucher";

export const ExpenseLedgerPage = () => {
  const navigate = useNavigate();
  const tableContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentLevel } = useNavigationPipeline();
  const isBusinessLevel = currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const {
    ledgerEntries,
    ledgerTotal,
    ledgerPage,
    ledgerHasMore,
    ledgerSummary,
    ledgerAccounts,
    isLoadingLedger,
    loadExpenseLedger,
  } = useExpenses();

  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const buildQuery = useCallback(
    (page = 1) => ({
      page,
      limit: 30,
      search: search || undefined,
      accountId: accountId === "all" ? undefined : accountId,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      companyId: companyFilter?.queryCompanyId,
    }),
    [search, accountId, startDate, endDate, companyFilter?.queryCompanyId]
  );

  useEffect(() => {
    loadExpenseLedger(buildQuery(1));
  }, [buildQuery, loadExpenseLedger]);

  const accountOptions = [
    { value: "all", label: "All Operating Expense Accounts" },
    ...ledgerAccounts.map((a) => ({
      value: a._id,
      label: `${a.accountName} (${a.accountCode})`,
    })),
  ];

  const handleExportCsv = () => {
    exportReportToCsv(
      "Expense Ledger Report",
      [
        { id: "date", label: "Date" },
        { id: "voucherNumber", label: "Voucher #" },
        { id: "accountName", label: "Expense Account" },
        { id: "narration", label: "Narration" },
        { id: "debit", label: "Debit (INR)" },
        { id: "credit", label: "Credit (INR)" },
      ],
      ledgerEntries.map((e) => ({
        date: formatISTDate(e.voucherDate),
        voucherNumber: e.voucherNumber || "",
        accountName: e.accountId?.accountName || "",
        narration: e.narration || "",
        debit: e.debit || 0,
        credit: e.credit || 0,
      })),
      { startDate, endDate }
    );
  };

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text overflow-hidden">
      {/* Tier 1: 4-Card KPI Summary */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-primary-soft border border-primary/20 text-primary flex items-center justify-center shrink-0">
            <TrendingUp className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Total Debit (Booked)</div>
            <div className="text-lg sm:text-xl font-bold font-mono text-text truncate">
              {formatCurrency(ledgerSummary.totalDebit || 0)}
            </div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-warning-soft border border-warning/20 text-warning flex items-center justify-center shrink-0">
            <RotateCcw className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Credits / Reversals</div>
            <div className="text-lg sm:text-xl font-bold font-mono text-text truncate">
              {formatCurrency(ledgerSummary.totalCredit || 0)}
            </div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-error-soft border border-error/20 text-error flex items-center justify-center shrink-0">
            <BookOpen className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Net Operating Expense</div>
            <div className="text-lg sm:text-xl font-bold font-mono text-text truncate">
              {formatCurrency(ledgerSummary.netExpense || 0)}
            </div>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs">
          <div className="size-9 rounded-lg bg-info-soft border border-info/20 text-info flex items-center justify-center shrink-0">
            <FileText className="size-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] text-text-muted">Ledger Entries</div>
            <div className="text-xl font-bold font-mono text-text">
              {ledgerSummary.entryCount || ledgerTotal || 0}
            </div>
            <div className="text-[10px] text-text-muted truncate">Excludes COGS / Purchases</div>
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

        <div className="flex-1 min-w-[200px]">
          <UIInput
            isTableSearch
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search voucher # or narration..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            isClearable
            onClear={() => setSearch("")}
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter?.selectedCompanyId || "all"}
          onChange={companyFilter?.setSelectedCompanyId}
          size="md"
          className="w-[170px]"
        />

        <div className="w-[210px]">
          <UISelect
            value={accountId}
            onChange={setAccountId}
            options={accountOptions}
            size="md"
          />
        </div>

        <UIInput
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          size="md"
          className="w-[145px]"
          title="From Date"
        />
        <UIInput
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          size="md"
          className="w-[145px]"
          title="To Date"
        />

        <UIButton
          variant="outline"
          size="md"
          startIcon={<RefreshCw className={cn("size-3.5", isLoadingLedger && "animate-spin")} />}
          onClick={() => loadExpenseLedger(buildQuery(1))}
        />
        <UIButton
          variant="outline"
          size="md"
          startIcon={<Download className="size-3.5" />}
          onClick={handleExportCsv}
        >
          CSV
        </UIButton>
        <UIButton
          variant="outline"
          size="md"
          startIcon={<Printer className="size-3.5" />}
          onClick={() =>
            printExpenseLedgerReport(ledgerEntries, ledgerSummary, { startDate, endDate })
          }
        >
          Print
        </UIButton>
      </div>

      {/* Tier 3: Scrollable Ledger Table */}
      <div className="flex-1 min-h-0 bg-surface rounded-xl border border-border overflow-hidden flex flex-col shadow-2xs">
        <UITableScrollArea containerRef={tableContainerRef}>
          <UIInfiniteScroll
            onLoadMore={() => {
              if (!isLoadingLedger && ledgerHasMore) {
                loadExpenseLedger(buildQuery((ledgerPage || 1) + 1));
              }
            }}
            hasMore={ledgerHasMore}
            isLoading={isLoadingLedger && ledgerEntries.length > 0}
            rootRef={tableContainerRef}
            endMessage={
              ledgerEntries.length > 0
                ? `Showing all ${ledgerTotal || ledgerEntries.length} ledger entry(ies)`
                : null
            }
          >
            <UITable stickyHeader className="w-full text-xs">
              <UITableHeader>
                <UITableRow>
                  <UITableHead className="w-[110px]">Date</UITableHead>
                  <UITableHead className="w-[145px]">Voucher #</UITableHead>
                  <UITableHead className="w-[210px]">Expense Account</UITableHead>
                  <UITableHead>Narration / Linked Expense</UITableHead>
                  <UITableHead className="w-[120px] text-right">Debit (₹)</UITableHead>
                  <UITableHead className="w-[120px] text-right">Credit (₹)</UITableHead>
                  <UITableHead className="w-[125px] text-right">Running Bal (₹)</UITableHead>
                  <UITableHead className="w-[70px] text-center">Open</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {isLoadingLedger && ledgerEntries.length === 0 ? (
                  <UITableLoading colSpan={8} rows={8} />
                ) : ledgerEntries.length === 0 ? (
                  <UITableEmpty
                    colSpan={8}
                    title="No expense ledger entries found"
                    description="Post rent, salary, electricity, or operating expenses to see their double-entry ledger lines here."
                  />
                ) : (
                  ledgerEntries.map((entry) => {
                    const acc = entry.accountId;
                    const linkedExp = entry.expense;
                    return (
                      <UITableRow key={entry._id} className="hover:bg-surface-alt/50">
                        <UITableCell className="whitespace-nowrap text-text-muted">
                          {formatISTDate(entry.voucherDate)}
                        </UITableCell>
                        <UITableCell className="font-mono font-semibold text-text whitespace-nowrap">
                          {entry.voucherNumber || "—"}
                        </UITableCell>
                        <UITableCell>
                          <div className="font-medium text-text truncate">
                            {acc?.accountName || "Expense Account"}
                          </div>
                          <div className="text-[10px] font-mono text-text-muted">
                            {acc?.accountCode || ""}
                          </div>
                        </UITableCell>
                        <UITableCell>
                          <div className="text-text truncate max-w-[340px]">
                            {entry.narration || "—"}
                          </div>
                          {linkedExp && (
                            <div className="text-[10.5px] text-primary font-mono">
                              {linkedExp.expenseNumber} · {linkedExp.categoryNameSnapshot}
                            </div>
                          )}
                        </UITableCell>
                        <UITableCell className="text-right font-mono font-semibold tabular-nums">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : "—"}
                        </UITableCell>
                        <UITableCell className="text-right font-mono tabular-nums text-warning">
                          {entry.credit > 0 ? formatCurrency(entry.credit) : "—"}
                        </UITableCell>
                        <UITableCell className="text-right font-mono font-bold tabular-nums">
                          {formatCurrency(entry.runningBalance || 0)}
                        </UITableCell>
                        <UITableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            {linkedExp?._id ? (
                              <button
                                type="button"
                                onClick={() => navigate(ROUTES.EXPENSE_DETAILS(linkedExp._id))}
                                className="p-1.5 rounded-lg hover:bg-surface-alt text-primary cursor-pointer"
                                title="Open Expense Voucher"
                              >
                                <ExternalLink className="size-3.5" />
                              </button>
                            ) : isBusinessLevel && acc?._id && acc?.accountGroupId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    ROUTES.LEDGER_ACCOUNT_ENTRIES(
                                      "EXPENSE",
                                      acc.accountGroupId,
                                      acc._id
                                    )
                                  )
                                }
                                className="p-1.5 rounded-lg hover:bg-surface-alt text-text-muted hover:text-text cursor-pointer"
                                title="Open General Ledger Statement"
                              >
                                <BookOpen className="size-3.5" />
                              </button>
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </div>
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

export default ExpenseLedgerPage;
