// src/features/dashboard/pages/BusinessDashboardPage.jsx

import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Store,
  ShoppingBag,
  Users,
  BarChart3,
  Landmark,
  ShoppingCart,
  ArrowRight,
  ChevronRight,
  Layers,
} from "lucide-react";

import { ROUTES } from "@/constants";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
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

  const { switchToStore, selectCompany, canEnterStore } = useNavigationPipeline();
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
          accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
          visible: canAny([PERMISSIONS.PURCHASE_VIEW, PERMISSIONS.SUPPLIER_VIEW]),
        },
        {
          id: "finance",
          label: "Accounting & Treasury",
          desc: "Ledgers, banks & GST",
          icon: Landmark,
          path: ROUTES.FINANCE,
          accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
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
          accent: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
          visible: canAny([PERMISSIONS.WORKSPACE_MEMBER_VIEW, PERMISSIONS.ROLE_VIEW]),
        },
        {
          id: "reports",
          label: "Reports & Registers",
          desc: "Daily sales, Sch-H & expiry",
          icon: BarChart3,
          path: ROUTES.REPORTS,
          accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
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
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          dateRange={compData?.companyInfo?.dateRangeFormatted}
          onRefresh={handleRefresh}
          isLoading={isWsLoading || (isScopedToCompany && isCompLoading)}
        />

        {/* Multi-company switcher (hidden cleanly when single company!) */}
        {hasMultiCompany && (
          <div className="flex items-center gap-2 flex-wrap px-3 py-2 rounded-xl bg-surface border border-border/80 shadow-2xs">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted mr-1">
              <Layers className="size-3.5 text-primary" />
              Company Scope:
            </span>
            <button
              type="button"
              onClick={() => selectCompany(null)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                !activeCompanyId
                  ? "bg-primary text-primary-contrast shadow-2xs"
                  : "bg-surface-alt hover:bg-surface-hover text-text-muted hover:text-text border border-border/60"
              }`}
            >
              All Companies ({companies.length})
            </button>
            {companies.map((comp) => {
              const cid = comp._id || comp.id;
              const isActive = String(activeCompanyId) === String(cid);
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => selectCompany(comp)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-primary text-primary-contrast shadow-2xs"
                      : "bg-surface-alt hover:bg-surface-hover text-text-muted hover:text-text border border-border/60"
                  }`}
                >
                  <Building2 className="size-3" />
                  <span>{comp.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Top 4 KPI Stat Grid */}
        {isScopedToCompany ? (
          <CompanyKpiGrid kpis={compData?.kpis} isLoading={isCompLoading} />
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

          {/* Direct Store Counter Launcher (7 cols or full width if no quick actions) */}
          <div
            className={`${
              quickActions.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
            } flex flex-col justify-between gap-2.5 p-3.5 rounded-xl bg-surface border border-border/90 shadow-2xs`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-text">
                  Direct Store Counter Launcher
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
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/80 bg-surface-alt/40 hover:border-emerald-500/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text truncate">
                          {b.name}
                        </p>
                        <p className="text-[10px] text-text-muted font-mono truncate">
                          {b.code || b.city || "Retail Store"}
                        </p>
                      </div>
                      {canEnterStore && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => switchToStore(b)}
                            className="px-2 py-1 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title="Open Store Dashboard"
                          >
                            <span>Store</span>
                            <ArrowRight className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              switchToStore(b, { targetRoute: ROUTES.SALES })
                            }
                            className="p-1.5 rounded-md bg-primary/10 hover:bg-primary/20 text-primary cursor-pointer transition-colors"
                            title="Jump straight to POS Billing"
                          >
                            <ShoppingCart className="size-3" />
                          </button>
                        </div>
                      )}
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
