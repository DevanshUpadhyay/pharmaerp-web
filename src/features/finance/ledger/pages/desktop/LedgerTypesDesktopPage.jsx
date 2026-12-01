import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Layers,
  FolderTree,
  BookOpen,
  Scale,
  Search,
  RefreshCw,
  RotateCcw,
  ChevronRight,
} from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { cn } from "@/lib/utils";
import { useCompanyFilter } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import { CompanyFilterSelect } from "@/components/shared";
import {
  UIButton,
  UIInput,
  UIBadge,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  uiToast,
} from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import PyramidStatCards from "../../components/PyramidStatCards";
import PyramidTableShell from "../../components/PyramidTableShell";
import {
  getAccountNatureMeta,
  formatStandingType,
} from "../../constants/accountNatureMeta";

const LedgerTypesDesktopPage = () => {
  const navigate = useNavigate();
  const scrollContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const { currentBranch } = useBranch();

  const {
    pyramidTypes = [],
    pyramidTypesSummary = {},
    getPyramidTypesStatus,
    getPyramidTypes,
  } = useLedger();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryCompanyId = companyFilter.queryCompanyId;
  const branchId = currentBranch?._id;

  const fetchTypes = useCallback(async () => {
    try {
      await getPyramidTypes({
        search: searchQuery || undefined,
        companyId: queryCompanyId,
        branchId,
      });
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    } catch (err) {
      uiToast.error("Failed to Load Account Types", typeof err === "string" ? err : undefined);
    }
  }, [getPyramidTypes, searchQuery, queryCompanyId, branchId]);

  useEffect(() => {
    fetchTypes();
  }, [fetchTypes]);

  const isLoading = getPyramidTypesStatus === API_STATUS.LOADING;

  const statCards = useMemo(() => {
    const netStanding = formatStandingType(pyramidTypesSummary.netBalanceType);
    return [
      {
        key: "types",
        title: "Account Categories",
        value: pyramidTypesSummary.totalTypes ?? 5,
        subtitle: "Primary accounting types",
        icon: Layers,
        color: "info",
      },
      {
        key: "groups",
        title: "Account Groups",
        value: pyramidTypesSummary.totalGroups ?? 0,
        subtitle: "Structured hierarchy groups",
        icon: FolderTree,
        color: "purple",
      },
      {
        key: "accounts",
        title: "Ledger Accounts",
        value: pyramidTypesSummary.totalAccounts ?? 0,
        subtitle: "Includes zero-balance ledgers",
        icon: BookOpen,
        color: "primary",
      },
      {
        key: "standing",
        title: `Net Standing (${netStanding})`,
        value: formatCurrency(pyramidTypesSummary.netBalance ?? 0),
        subtitle: `Dr ${formatCurrency(pyramidTypesSummary.totalDebit ?? 0)} · Cr ${formatCurrency(pyramidTypesSummary.totalCredit ?? 0)}`,
        icon: Scale,
        color: netStanding === "DR" ? "success" : "warning",
      },
    ];
  }, [pyramidTypesSummary]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setSearchQuery("");
  }, []);

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans transition-colors overflow-hidden select-none">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <PyramidStatCards
        cards={statCards}
        isLoading={isLoading && pyramidTypes.length === 0}
      />

      {/* ── 2. Streamlined Single-Row Filter Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="flex-1 min-w-[240px] sm:min-w-[280px]">
          <UIInput
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search account types (Asset, Liability, Equity, Income, Expense)..."
            startIcon={<Search className="size-4 text-text-muted" />}
            size="md"
            variant="outline"
            isClearable
            onClear={handleResetFilters}
            className="w-full"
          />
        </div>

        <CompanyFilterSelect
          value={companyFilter.selectedCompanyId || "all"}
          onChange={companyFilter.setSelectedCompanyId}
          size="md"
          className="w-[170px] sm:w-[195px]"
        />

        {Boolean(searchInput || searchQuery) && (
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            onClick={handleResetFilters}
            startIcon={<RotateCcw className="size-3.5 text-text-muted" />}
            className="h-10 px-2.5 text-xs text-text-muted hover:text-text"
            title="Reset search"
          >
            Reset
          </UIButton>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <UIButton
            type="button"
            variant="ghost"
            size="md"
            disabled={isLoading}
            onClick={fetchTypes}
            className="h-10 w-10 p-0 text-text-muted hover:text-text cursor-pointer"
            title="Refresh account types"
          >
            <RefreshCw
              className={cn(
                "size-4 text-text-muted hover:text-primary",
                isLoading && "animate-spin text-primary",
              )}
            />
          </UIButton>
        </div>
      </div>

      {/* ── 3. Constrained-Height Table with Sticky Header ── */}
      <PyramidTableShell
        scrollContainerRef={scrollContainerRef}
        hasMore={false}
        isLoading={isLoading && pyramidTypes.length === 0}
        total={pyramidTypes.length}
        loadedCount={pyramidTypes.length}
        entityLabel="account types"
      >
        <UITableHeader
          sticky
          className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs"
        >
          <UITableRow className="border-b border-border text-[11px] font-semibold text-text uppercase tracking-wider bg-surface-alt h-10">
            <UITableHead sticky className="min-w-[260px]">
              Account Type
            </UITableHead>
            <UITableHead sticky align="center" className="min-w-[130px]">
              Normal Side
            </UITableHead>
            <UITableHead sticky align="center" className="min-w-[100px]">
              Groups
            </UITableHead>
            <UITableHead sticky align="center" className="min-w-[100px]">
              Accounts
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[140px]">
              Total Debit
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[140px]">
              Total Credit
            </UITableHead>
            <UITableHead sticky align="right" className="min-w-[160px]">
              Net Balance
            </UITableHead>
            <UITableHead sticky align="right" className="w-[90px]">
              Explore
            </UITableHead>
          </UITableRow>
        </UITableHeader>

        <UITableBody>
          {isLoading && pyramidTypes.length === 0 ? (
            <UITableLoading colSpan={8} rows={5} />
          ) : pyramidTypes.length === 0 ? (
            <UITableEmpty
              colSpan={8}
              title="No matching account types"
              description="Clear your search filter to inspect all 5 primary accounting classifications."
              action={
                searchQuery ? (
                  <UIButton size="sm" variant="outline" onClick={handleResetFilters}>
                    Clear Search
                  </UIButton>
                ) : null
              }
            />
          ) : (
            pyramidTypes.map((item) => {
              const meta = getAccountNatureMeta(item.nature);
              const IconComp = meta.icon;
              const standing = formatStandingType(item.netBalanceType);

              return (
                <UITableRow
                  key={item.nature}
                  onClick={() => navigate(`${ROUTES.LEDGER}/${item.nature}`)}
                  className="group cursor-pointer transition-colors hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                >
                  <UITableCell className="py-2.5 px-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "size-8 rounded-lg border flex items-center justify-center shrink-0 shadow-2xs",
                          meta.accentBg,
                        )}
                      >
                        <IconComp className="size-4" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-xs sm:text-sm text-text group-hover:text-primary transition-colors truncate">
                            {meta.label}
                          </span>
                          <UIBadge variant="soft" color={meta.badgeColor} size="xs">
                            {item.nature}
                          </UIBadge>
                        </div>
                        <span className="text-[11px] text-text-muted truncate max-w-md">
                          {meta.description}
                        </span>
                      </div>
                    </div>
                  </UITableCell>

                  <UITableCell align="center" className="py-2.5 px-3.5 whitespace-nowrap">
                    <UIBadge
                      variant="outline"
                      color={meta.normalBalance === "dr" ? "info" : "purple"}
                      size="xs"
                    >
                      {meta.normalLabel}
                    </UIBadge>
                  </UITableCell>

                  <UITableCell align="center" mono className="py-2.5 px-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-alt border border-border/70 text-xs font-semibold">
                      {item.groupCount ?? 0}
                    </span>
                  </UITableCell>

                  <UITableCell align="center" mono className="py-2.5 px-3.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-alt border border-border/70 text-xs font-semibold">
                      {item.accountCount ?? 0}
                    </span>
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
                    {formatCurrency(item.debitTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5 text-xs font-medium text-text-muted">
                    {formatCurrency(item.creditTotal ?? 0)}
                  </UITableCell>

                  <UITableCell align="right" mono className="py-2.5 px-3.5">
                    <div className="inline-flex items-center justify-end gap-1.5 font-bold text-xs sm:text-sm text-text">
                      <span>{formatCurrency(item.netBalance ?? 0)}</span>
                      <UIBadge
                        variant="soft"
                        color={standing === "DR" ? "info" : "purple"}
                        size="xs"
                      >
                        {standing}
                      </UIBadge>
                    </div>
                  </UITableCell>

                  <UITableCell align="right" className="py-2.5 px-3.5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                      Groups
                      <ChevronRight className="size-4" />
                    </span>
                  </UITableCell>
                </UITableRow>
              );
            })
          )}
        </UITableBody>
      </PyramidTableShell>
    </div>
  );
};

export default LedgerTypesDesktopPage;
