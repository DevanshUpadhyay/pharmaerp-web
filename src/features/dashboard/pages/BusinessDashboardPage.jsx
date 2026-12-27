// src/features/dashboard/pages/BusinessDashboardPage.jsx

import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Store,
  ShoppingBag,
  Users,
  BarChart3,
  Landmark,
  ChevronRight,
  Wallet,
  Building2,
  Truck,
} from "lucide-react";

import { ROUTES } from "@/constants";
import usePermission from "@/hooks/usePermission";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { PERMISSIONS } from "@/constants/permissions";

import {
  useWorkspaceDashboardData,
  useCompanyDashboardData,
} from "../hooks";
import {
  WorkspaceKpiGrid,
  WorkspaceCompaniesCard,
  WorkspaceBranchesCard,
  WorkspaceMembersCard,
  WorkspaceRolesCard,
  WorkspaceSubscriptionCard,
} from "../components/workspace";
import {
  CompanyDashboardHeader,
  CompanyKpiGrid,
  CompanySalesPurchasesChartCard,
  CompanyBranchPerformanceCard,
  CompanyCategoryDonutCard,
  CompanyTopSellingProductsCard,
  CompanyGstSummaryCard,
  CompanyInventoryAlertsCard,
  CompanyRecentPurchasesCard,
  CompanyRecentSalesCard,
  CompanyInterBranchTransfersCard,
} from "../components/company";

export const BusinessDashboardPage = () => {
  const navigate = useNavigate();
  const [timeframe, setTimeframe] = useState("This Month");

  const { can, canAny } = usePermission();
  const { currentWorkspace } = useWorkspace();
  const { companies = [], currentCompany } = useCompany();
  const {
    branches: companyBranches = [],
    workspaceBranches = [],
    getCompanyBranches,
    getWorkspaceBranches,
  } = useBranch();

  const hasMultiCompany = companies.length > 1;
  const activeCompanyId = currentCompany?._id || currentCompany?.id || null;
  const isScopedToCompany = Boolean(activeCompanyId);

  const {
    data: wsData,
    isLoading: isWsLoading,
    refresh: refreshWs,
  } = useWorkspaceDashboardData(timeframe);

  const {
    data: compData,
    isLoading: isCompLoading,
    refresh: refreshComp,
  } = useCompanyDashboardData(timeframe, null);

  useEffect(() => {
    if (activeCompanyId) {
      getCompanyBranches?.(activeCompanyId).catch(() => null);
    } else if (typeof getWorkspaceBranches === "function") {
      getWorkspaceBranches().catch(() => null);
    }
  }, [activeCompanyId, getCompanyBranches, getWorkspaceBranches]);

  const launcherBranches = useMemo(() => {
    if (activeCompanyId && companyBranches.length > 0) return companyBranches;
    if (workspaceBranches.length > 0) return workspaceBranches;
    if (wsData?.branches?.length > 0) return wsData.branches;
    return companyBranches;
  }, [activeCompanyId, companyBranches, workspaceBranches, wsData?.branches]);

  const handleRefresh = () => {
    refreshWs?.();
    if (isScopedToCompany) refreshComp?.();
  };

  const quickActions = useMemo(
    () =>
      [
        {
          id: "purchases",
          label: "Purchases & Suppliers",
          desc: "Inward bills & distributors",
          icon: ShoppingBag,
          path: ROUTES.PURCHASES,
          accent: "bg-primary-soft text-primary border-primary/20",
          visible: canAny([PERMISSIONS.PURCHASE_VIEW, PERMISSIONS.SUPPLIER_VIEW]),
        },
        {
          id: "finance",
          label: "General Ledger",
          desc: "Accounts, ledgers & balances",
          icon: Landmark,
          path: ROUTES.LEDGER,
          accent: "bg-primary-soft text-primary border-primary/20",
          visible: canAny([
            PERMISSIONS.LEDGER_VIEW,
            PERMISSIONS.ACCOUNT_VIEW,
            PERMISSIONS.BANK_ACCOUNT_VIEW,
          ]),
        },
        {
          id: "members",
          label: "Staff & Permissions",
          desc: "Team access & roles",
          icon: Users,
          path: ROUTES.MEMBERS,
          accent: "bg-primary-soft text-primary border-primary/20",
          visible: canAny([PERMISSIONS.WORKSPACE_MEMBER_VIEW, PERMISSIONS.ROLE_VIEW]),
        },
        {
          id: "reports",
          label: "Reports & Registers",
          desc: "Daily sales, Sch-H & expiry",
          icon: BarChart3,
          path: ROUTES.REPORTS,
          accent: "bg-primary-soft text-primary border-primary/20",
          visible: can(PERMISSIONS.REPORT_VIEW),
        },
      ].filter((a) => a.visible),
    [can, canAny],
  );

  const headerCompanyInfo = isScopedToCompany
    ? compData?.companyInfo || {
        companyName: currentCompany?.name || "Business Entity",
        gstin: currentCompany?.gstin || currentCompany?.taxInfo?.gstNumber,
        activeBranchesCount: launcherBranches.length,
      }
    : {
        companyName: currentWorkspace?.name || "All Companies",
        activeBranchesCount: launcherBranches.length,
      };

  return (
    <section className="min-h-[100dvh] w-full bg-bg px-3 sm:px-5 py-4 font-sans text-text dashboard-no-scrollbar">
      <div className="max-w-[1600px] mx-auto space-y-4">
        {/* 1. Unified Business Header */}
        <CompanyDashboardHeader
          companyInfo={headerCompanyInfo}
          isScopedToCompany={isScopedToCompany}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          dateRange={compData?.companyInfo?.dateRangeFormatted}
          onRefresh={handleRefresh}
          isLoading={isWsLoading || (isScopedToCompany && isCompLoading)}
        />

        {/* 2. Top 4 KPI Stat Grid */}
        {isScopedToCompany ? (
          <>
            <CompanyKpiGrid kpis={compData?.kpis} isLoading={isCompLoading} />
            {compData?.kpis?.grandTotalCash !== undefined && (
              <div
                onClick={() => navigate(ROUTES.COMPANY_CASH)}
                className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 cursor-pointer"
              >
                <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs hover:border-primary/40 transition-colors">
                  <div className="size-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <Wallet className="size-4.5 stroke-[1.8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-text-muted truncate">
                      Company Cash Vault
                    </div>
                    <div className="text-lg font-bold font-mono text-primary leading-tight tabular-nums truncate">
                      ₹{(Number(compData.kpis.companyCashBalance) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs hover:border-primary/40 transition-colors">
                  <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
                    <Building2 className="size-4.5 stroke-[1.8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-text-muted truncate">
                      Branches (Run + Reserve)
                    </div>
                    <div className="text-lg font-bold font-mono text-text leading-tight tabular-nums truncate">
                      ₹{((Number(compData.kpis.totalBranchRunningCash) || 0) + (Number(compData.kpis.totalBranchFrozenCash) || 0)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs hover:border-primary/40 transition-colors">
                  <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
                    <Truck className="size-4.5 stroke-[1.8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-warning truncate">
                      Cash In Transit
                    </div>
                    <div className="text-lg font-bold font-mono text-warning leading-tight tabular-nums truncate">
                      ₹{(Number(compData.kpis.cashInTransitTotal) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs hover:border-primary/40 transition-colors">
                  <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
                    <Landmark className="size-4.5 stroke-[1.8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-success truncate">
                      Grand Total Cash
                    </div>
                    <div className="text-lg font-bold font-mono text-success leading-tight tabular-nums truncate">
                      ₹{(Number(compData.kpis.grandTotalCash) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <WorkspaceKpiGrid kpis={wsData?.kpis} isLoading={isWsLoading} />
        )}

        {/* 3. Quick Business Operations & Direct Store Launcher */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Quick Actions (5 cols) */}
          {quickActions.length > 0 && (
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => navigate(act.path)}
                    className="group flex items-center justify-between gap-2.5 p-3 rounded-xl bg-surface border border-border/90 hover:border-primary/50 text-left transition-all cursor-pointer shadow-2xs hover:shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`size-9 rounded-lg border flex items-center justify-center shrink-0 ${act.accent}`}
                      >
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-text group-hover:text-primary block truncate transition-colors">
                          {act.label}
                        </span>
                        <span className="text-[11px] text-text-muted block truncate">
                          {act.desc}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-text-muted group-hover:text-primary shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Store Counters Overview (7 cols or full width if no quick actions) */}
          <div
            className={`${
              quickActions.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
            } flex flex-col justify-between gap-2.5 p-3.5 rounded-xl bg-surface border border-border/90 shadow-2xs`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="size-4 text-primary" />
                <span className="text-xs font-bold text-text">
                  Store Counters
                </span>
                <span className="text-[11px] text-text-muted">
                  ({launcherBranches.length}{" "}
                  {launcherBranches.length === 1 ? "store" : "stores"})
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate(ROUTES.BRANCHES)}
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Manage Stores</span>
                <ChevronRight className="size-3.5" />
              </button>
            </div>

            {launcherBranches.length === 0 ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-alt/60 border border-dashed border-border">
                <p className="text-xs text-text-muted">
                  Create your first retail pharmacy store counter to launch POS billing and shifts.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.CREATE_BRANCH)}
                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-contrast text-xs font-semibold shrink-0 cursor-pointer"
                >
                  + Add Store
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {launcherBranches.slice(0, 6).map((b) => {
                  const bid = b._id || b.id;
                  return (
                    <div
                      key={bid}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/80 bg-surface-alt/40"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text truncate">
                          {b.name}
                        </p>
                        <p className="text-[10px] text-text-muted font-mono truncate">
                          {b.code || b.city || "Retail Store"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 4. Financial, Sales & Inventory Analytics (When scoped to Company or single company) */}
        {isScopedToCompany && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start">
              <div className="md:col-span-2 lg:col-span-5 flex flex-col min-w-0">
                <CompanySalesPurchasesChartCard
                  chartData={compData?.salesVsPurchasesChart}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-4 flex flex-col min-w-0">
                <CompanyBranchPerformanceCard
                  branches={compData?.branchPerformance}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-3 flex flex-col min-w-0">
                <CompanyCategoryDonutCard
                  categoryData={compData?.categoryDistribution}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start">
              <div className="md:col-span-2 lg:col-span-5 flex flex-col min-w-0">
                <CompanyTopSellingProductsCard
                  products={compData?.topSellingProducts}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-4 flex flex-col min-w-0">
                <CompanyGstSummaryCard
                  gstData={compData?.gstSummary}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-3 flex flex-col min-w-0">
                <CompanyInventoryAlertsCard
                  alerts={compData?.inventoryAlerts}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start">
              <div className="md:col-span-2 lg:col-span-5 flex flex-col min-w-0">
                <CompanyRecentPurchasesCard
                  purchases={compData?.recentPurchases}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-4 flex flex-col min-w-0">
                <CompanyRecentSalesCard
                  sales={compData?.recentSales}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
              <div className="md:col-span-1 lg:col-span-3 flex flex-col min-w-0">
                <CompanyInterBranchTransfersCard
                  transfers={compData?.interBranchTransfers}
                  className="h-fit"
                  isLoading={isCompLoading}
                />
              </div>
            </div>
          </>
        )}

        {/* 5. Organization, Stores, Staff & Plan Overview */}
        {hasMultiCompany && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 flex flex-col min-w-0">
              <WorkspaceCompaniesCard
                companies={wsData?.companies}
                isLoading={isWsLoading}
              />
            </div>
            <div className="lg:col-span-6 flex flex-col min-w-0">
              <WorkspaceBranchesCard
                branches={wsData?.branches}
                isLoading={isWsLoading}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 flex flex-col min-w-0">
            <WorkspaceMembersCard
              members={wsData?.members}
              isLoading={isWsLoading}
            />
          </div>
          <div className="lg:col-span-5 flex flex-col min-w-0">
            <WorkspaceRolesCard
              roles={wsData?.roles}
              isLoading={isWsLoading}
            />
          </div>
        </div>

        <div className="w-full">
          <WorkspaceSubscriptionCard
            usageData={wsData?.subscription}
            compliance={wsData?.compliance}
            isLoading={isWsLoading}
          />
        </div>
      </div>
    </section>
  );
};

export default BusinessDashboardPage;
