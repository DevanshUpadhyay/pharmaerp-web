import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, RefreshCw, RotateCcw } from "lucide-react";

import { API_STATUS, ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import { useCompanyFilter } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import { CompanyFilterSelect } from "@/components/shared";
import { UIButton, UIBadge, UISearchInput, UISkeleton, uiToast } from "@/components/ui";

import useLedger from "../../hooks/useLedger";
import {
  getAccountNatureMeta,
  formatStandingType,
} from "../../constants/accountNatureMeta";

const LedgerTypesMobileView = () => {
  const navigate = useNavigate();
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

  const queryCompanyId = companyFilter.queryCompanyId;
  const branchId = currentBranch?._id;

  const fetchTypes = useCallback(async () => {
    try {
      await getPyramidTypes({
        search: searchQuery || undefined,
        companyId: queryCompanyId,
        branchId,
      });
    } catch (err) {
      uiToast.error("Failed to Load Account Types", typeof err === "string" ? err : undefined);
    }
  }, [getPyramidTypes, searchQuery, queryCompanyId, branchId]);

  useEffect(() => {
    fetchTypes();
  }, [fetchTypes]);

  const isLoading = getPyramidTypesStatus === API_STATUS.LOADING;
  const standing = formatStandingType(pyramidTypesSummary.netBalanceType);

  return (
    <div className="p-3 pb-6 space-y-3 bg-bg min-h-full">
      {/* Compact Overview Banner */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Chart &amp; Ledger Pyramid
            </p>
            <p className="text-lg font-bold font-mono text-text">
              {formatCurrency(pyramidTypesSummary.netBalance ?? 0)}{" "}
              <UIBadge variant="soft" color={standing === "DR" ? "info" : "purple"} size="xs">
                {standing} Net
              </UIBadge>
            </p>
          </div>
          <UIButton
            size="sm"
            variant="outline"
            startIcon={<RefreshCw className="size-3.5" />}
            onClick={fetchTypes}
            isLoading={isLoading}
          >
            Refresh
          </UIButton>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60 text-center">
          <div>
            <span className="text-[10px] text-text-muted block">Types</span>
            <span className="text-xs font-bold font-mono">{pyramidTypesSummary.totalTypes ?? 5}</span>
          </div>
          <div>
            <span className="text-[10px] text-text-muted block">Groups</span>
            <span className="text-xs font-bold font-mono">{pyramidTypesSummary.totalGroups ?? 0}</span>
          </div>
          <div>
            <span className="text-[10px] text-text-muted block">Accounts</span>
            <span className="text-xs font-bold font-mono">{pyramidTypesSummary.totalAccounts ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <UISearchInput
          size="sm"
          shortcut=""
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onSearch={(val) => setSearchQuery(val.trim())}
          placeholder="Search Asset, Liability, Equity, Income..."
        />
        {companyFilter.isWorkspaceLevel && (
          <CompanyFilterSelect
            size="sm"
            value={companyFilter.selectedCompanyId}
            onChange={companyFilter.setSelectedCompanyId}
            className="w-full"
          />
        )}
      </div>

      {/* Type Cards */}
      {isLoading && pyramidTypes.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <UISkeleton key={idx} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : pyramidTypes.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-text">No matching account types</p>
          <UIButton
            size="sm"
            variant="outline"
            startIcon={<RotateCcw className="size-3.5" />}
            onClick={() => {
              setSearchInput("");
              setSearchQuery("");
            }}
          >
            Reset Search
          </UIButton>
        </div>
      ) : (
        <div className="space-y-2.5">
          {pyramidTypes.map((item) => {
            const meta = getAccountNatureMeta(item.nature);
            const IconComp = meta.icon;
            const itemStanding = formatStandingType(item.netBalanceType);

            return (
              <div
                key={item.nature}
                onClick={() => navigate(`${ROUTES.LEDGER}/${item.nature}`)}
                className="bg-surface border border-border rounded-xl p-3.5 shadow-2xs active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`size-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.accentBg}`}
                    >
                      <IconComp className="size-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-text">{meta.label}</span>
                        <UIBadge variant="soft" color={meta.badgeColor} size="xs">
                          {item.nature}
                        </UIBadge>
                      </div>
                      <p className="text-[11px] text-text-muted line-clamp-1">{meta.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-text-muted shrink-0 mt-1" />
                </div>

                <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between text-xs">
                  <span className="text-text-muted">
                    <strong className="text-text font-mono">{item.groupCount ?? 0}</strong> Groups ·{" "}
                    <strong className="text-text font-mono">{item.accountCount ?? 0}</strong> Accounts
                  </span>
                  <div className="flex items-center gap-1 font-bold font-mono text-text">
                    <span>{formatCurrency(item.netBalance ?? 0)}</span>
                    <UIBadge
                      variant="soft"
                      color={itemStanding === "DR" ? "info" : "purple"}
                      size="xs"
                    >
                      {itemStanding}
                    </UIBadge>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LedgerTypesMobileView;
