import { createBrowserRouter, Navigate } from "react-router-dom";

import { ROUTES } from "@/constants";

import {
  PublicLayout,
  AuthLayout,
  AppLayout,
} from "@/layouts";

import {
  GuestRoute,
  ProtectedRoute,
  WorkspaceRequiredRoute,
  PermissionGuard,
  SetupCenterGuard,
  CompanyRequiredGuard,
  ActiveCompanyGuard,
  ActiveBranchGuard,
  PipelineLevelGuard,
} from "@/guards";
import { PIPELINE_LEVELS } from "@/contexts/routePipelinePolicy";

import authRoutes from "@/features/auth/routes/authRoutes";
import userRoutes from "@/features/user/routes/userRoutes";

import { AcceptInvitationPage } from "@/features/workspace/pages";
import { RouteErrorBoundary } from "@/components/shared/RouteErrorBoundary";
import workspaceRoutes from "@/features/workspace/routes/workspaceRoutes";
import setupRoutes from "@/features/setup/routes/setupRoutes";
import dashboardRoutes from "@/features/dashboard/routes/dashboardRoutes";

import { createCompanyRoutes, existingCompanyRoutes } from "@/features/company/routes/companyRoutes";
import { createBranchRoutes, existingBranchRoutes } from "@/features/branch/routes/branchRoutes";
import accessControlRoutes from "@/features/access-control/routes/accessControlRoutes";
import catalogRoutes from "@/features/catalog/routes/catalogRoutes";
import subscriptionRoutes from "@/features/subscription/routes/subscriptionRoutes";

import globalProductRoutes from "@/features/global-products/routes/globalProductRoutes";
import workspaceProductRoutes from "@/features/workspace-products/routes/workspaceProductRoutes";
import settingsRoutes from "@/features/settings/routes/settingsRoutes";

import HomePage from "@/pages/HomePage";
import UIShowcasePage from "@/pages/UIShowcasePage";

import { LandingPage } from "@/features/landing";
import StockMetricsPage from "@/features/stock-metrics/pages/StockMetricsPage";
import SupplierInventoryPage from "@/features/stock-metrics/pages/SupplierInventoryPage";
import ExpiredScrapItemsPage from "@/features/stock-metrics/pages/ExpiredScrapItemsPage";
import TransferOrdersPage from "@/pages/inventory/TransferOrdersPage";
import CreateTransferOrderPage from "@/pages/inventory/CreateTransferOrderPage";
import hsnMasterRoutes from "@/features/hsn-master/routes/hsnMasterRoutes";
import manufacturerMasterRoutes from "@/features/manufacturer-master/routes/manufacturerMasterRoutes";
import uomMasterRoutes from "@/features/uom-master/routes/uomMasterRoutes";
import categoryMasterRoutes from "@/features/category-master/routes/categoryMasterRoutes";
import productFormMasterRoutes from "@/features/product-form-master/routes/productFormMasterRoutes";
import saltMasterRoutes from "@/features/salt-master/routes/saltMasterRoutes";
import bankMasterRoutes from "@/features/bank-master/routes/bankMasterRoutes";
import marketplaceStoreRoutes from "@/features/marketplace/stores/routes/marketplaceStoreRoutes";
import marketplaceProductRoutes from "@/features/marketplace/products/routes/marketplaceProductRoutes";
import customerRoutes from "@/features/parties/customers/routes/customerRoutes";
import supplierRoutes from "@/features/parties/suppliers/routes/supplierRoutes";
import doctorRoutes from "@/features/doctors/routes/doctorRoutes";
import employeeRoutes from "@/features/employees/routes/employeeRoutes";
import journalVoucherRoutes from "@/features/finance/journal-vouchers/routes/journalVoucherRoutes";
import expenseRoutes from "@/features/finance/expenses/routes/expenseRoutes";
import salaryRoutes from "@/features/finance/salaries/routes/salaryRoutes";
import fundTransferRoutes from "@/features/finance/treasury/fund-transfers/routes/fundTransferRoutes";
import cashExchangeRoutes from "@/features/finance/treasury/cash-management/exchange-cash/routes/cashExchangeRoutes";
import chequeRoutes from "@/features/finance/treasury/cheque-management/routes/chequeRoutes";
import bankDepositSlipRoutes from "@/features/finance/treasury/bank-deposit-slips/routes/bankDepositSlipRoutes";
import bankAccountRoutes from "@/features/finance/treasury/bank-management/bank-accounts/routes/bankAccountRoutes";
import branchCashRoutes from "@/features/finance/treasury/cash-management/branch-cash/routes/branchCashRoutes";
import companyCashRoutes from "@/features/finance/treasury/cash-management/company-cash/routes/companyCashRoutes";
import companyCashTransferSlipRoutes from "@/features/finance/treasury/company-cash-transfer-slips/routes/companyCashTransferSlipRoutes";

import paymentQrRoutes from "@/features/finance/treasury/payment-qr/routes/paymentQrRoutes";
import bankTransactionRoutes from "@/features/finance/treasury/bank-management/bank-transactions/routes/bankTransactionRoutes";
import cashTransactionRoutes from "@/features/finance/treasury/cash-management/cash-transactions/routes/cashTransactionRoutes";
import financialPeriodRoutes from "@/features/finance/financial-periods/routes/financialPeriodRoutes";
import ledgerRoutes from "@/features/finance/ledger/routes/ledgerRoutes";
import gstLedgerRoutes from "@/features/finance/gst-ledger/routes/gstLedgerRoutes";
import reportsRoutes from "@/features/finance/reports/routes/reportsRoutes";
import { ReportsHubPage } from "@/features/reports";

import salesRoutes from "@/features/sales/routes/salesRoutes";
import billingRoutes from "@/features/billing/routes/billingRoutes";
import salesReturnRoutes from "@/features/sales-returns/routes/salesReturnRoutes";
import purchasesRoutes from "@/features/purchases/routes/purchasesRoutes";
import helpCenterRoutes from "@/features/help-center/routes/helpCenterRoutes";
import operationsRoutes from "@/features/operations/routes/operationsRoutes";
import { BranchOperationsHubPage } from "@/features/branch-operations";
import NotFoundPage from "@/pages/NotFoundPage";

/**
 * Guards a list of routes with action-level granularity:
 * - If route path contains /create, /invite, /import, or /new -> `${domain}:create`
 * - If route path contains /edit, /settings, or /assign -> `${domain}:update`
 * - Otherwise -> `${domain}:view`
 */
const guardRouteList = (routeList, baseDomain, overrides = {}) => {
  return routeList.map((route) => {
    if (overrides[route.path]) {
      const perm = overrides[route.path];
      return {
        ...route,
        element: Array.isArray(perm) ? (
          <PermissionGuard permissions={perm}>{route.element}</PermissionGuard>
        ) : (
          <PermissionGuard permission={perm}>{route.element}</PermissionGuard>
        ),
      };
    }

    const pathStr = String(route.path || "").toLowerCase();
    let action = "view";

    if (
      pathStr.includes("/create") ||
      pathStr.includes("/invite") ||
      pathStr.includes("/import") ||
      pathStr.includes("/new")
    ) {
      action = "create";
    } else if (
      pathStr.includes("/edit") ||
      pathStr.includes("/settings") ||
      pathStr.includes("/assign")
    ) {
      action = "update";
    }

    const permissionKey = `${baseDomain}:${action}`;

    return {
      ...route,
      element: (
        <PermissionGuard permission={permissionKey}>
          {route.element}
        </PermissionGuard>
      ),
    };
  });
};

export const router = createBrowserRouter([
  // Public
  {
    element: (
      <GuestRoute>
        <PublicLayout />
      </GuestRoute>
    ),
    children: [
      {
        path: ROUTES.HOME,
        element: <LandingPage />,
      },
      {
        path: "/features",
        element: <HomePage />,
      },
      {
        path: "/pricing",
        element: <HomePage />,
      },
      {
        path: "/blog",
        element: <HomePage />,
      },
      {
        path: "/contact",
        element: <HomePage />,
      },
      {
        path: "/about",
        element: <HomePage />,
      },
      {
        path: "/privacy-policy",
        element: <HomePage />,
      },
      {
        path: "/terms-of-service",
        element: <HomePage />,
      },
      {
        path: "/ui-showcase",
        element: <UIShowcasePage />,
      },
      {
        path: "/ui-components",
        element: <UIShowcasePage />,
      },
    ],
  },

  // Auth
  {
    element: (
      <GuestRoute>
        <AuthLayout />
      </GuestRoute>
    ),
    children: authRoutes,
  },

  // Public/Hybrid Workspace Invitation Acceptance
  {
    path: ROUTES.ACCEPT_WORKSPACE_INVITATION,
    element: <AcceptInvitationPage />,
  },

  // Protected ERP Application & Setup Onboarding
  {
    element: (
      <ProtectedRoute>
        <WorkspaceRequiredRoute>
          <AppLayout />
        </WorkspaceRequiredRoute>
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      // ── Legacy /choose-mode redirect ──
      {
        path: "/choose-mode",
        element: <Navigate to={ROUTES.DASHBOARD} replace />,
      },
      // ── Step 1 & Core Essentials (Always accessible once workspace exists) ──
      ...setupRoutes,
      ...userRoutes,
      ...settingsRoutes,
      ...helpCenterRoutes,
      ...guardRouteList(createCompanyRoutes, "company").map((route) => ({
        ...route,
        element: (
          <PipelineLevelGuard
            allowedLevels={[PIPELINE_LEVELS.BUSINESS]}
            allowDuringOnboarding
          >
            {route.element}
          </PipelineLevelGuard>
        ),
      })),

      // ── Step 2 & Company Branch Creation (Requires active company selection) ──
      {
        element: <ActiveCompanyGuard />,
        children: [
          ...guardRouteList(createBranchRoutes, "branch").map((route) => ({
            ...route,
            element: (
              <PipelineLevelGuard
                allowedLevels={[PIPELINE_LEVELS.BUSINESS]}
                allowDuringOnboarding
              >
                {route.element}
              </PipelineLevelGuard>
            ),
          })),
        ],
      },

      // ── Guarded by CompanyRequiredGuard (Requires Step 1 Company to be created) ──
      {
        element: <CompanyRequiredGuard />,
        children: [
          {
            element: (
              <PipelineLevelGuard
                allowedLevels={[PIPELINE_LEVELS.BUSINESS]}
                allowDuringOnboarding
              />
            ),
            children: [
              ...guardRouteList(existingCompanyRoutes, "company"),
              ...guardRouteList(existingBranchRoutes, "branch"),
            ],
          },
        ],
      },

      // ── Guarded Operational Application (Requires 100% Setup Complete) ──
      {
        element: <SetupCenterGuard />,
        children: [
          ...dashboardRoutes.map((route) => {
            if (route.path === ROUTES.BUSINESS_DASHBOARD) {
              return {
                ...route,
                element: (
                  <PipelineLevelGuard allowedLevels={[PIPELINE_LEVELS.BUSINESS]}>
                    {route.element}
                  </PipelineLevelGuard>
                ),
              };
            }
            if (route.path === ROUTES.STORE_DASHBOARD) {
              return {
                ...route,
                element: (
                  <ActiveCompanyGuard>
                    <ActiveBranchGuard>
                      <PipelineLevelGuard allowedLevels={[PIPELINE_LEVELS.STORE]}>
                        {route.element}
                      </PipelineLevelGuard>
                    </ActiveBranchGuard>
                  </ActiveCompanyGuard>
                ),
              };
            }
            return route;
          }),

          // ── Business Level Routes (Head Office & Org Governance) ──
          {
            element: (
              <PipelineLevelGuard allowedLevels={[PIPELINE_LEVELS.BUSINESS]} />
            ),
            children: [
              // Legacy starter & multi-company hub redirects
              {
                path: "/workspace-operations",
                element: <Navigate to={ROUTES.BUSINESS_DASHBOARD} replace />,
              },
              {
                path: "/company-operations",
                element: <Navigate to={ROUTES.BUSINESS_DASHBOARD} replace />,
              },
              {
                path: "/company/operations",
                element: <Navigate to={ROUTES.BUSINESS_DASHBOARD} replace />,
              },

              // Organization & Members
              ...guardRouteList(workspaceRoutes, "workspace", {
                [ROUTES.WORKSPACE_MEMBERS]: "workspace-member:view",
                "/members/:memberId": "workspace-member:view",
                [ROUTES.WORKSPACE_INVITATIONS]: "workspace-member:view",
                [ROUTES.INVITE_WORKSPACE_MEMBER]: "workspace-member:create",
              }),

              // Roles & Permissions
              ...guardRouteList(accessControlRoutes, "role"),

              // Subscriptions
              ...subscriptionRoutes.map((route) => ({
                ...route,
                element: (
                  <PermissionGuard permission="subscription:view">
                    {route.element}
                  </PermissionGuard>
                ),
              })),
            ],
          },

          // ── Guarded by ActiveCompanyGuard (Auto-hydrated on single company; All Companies supported) ──
          {
            element: <ActiveCompanyGuard />,
            children: [
              // ── Business Level Accounting, Suppliers & Catalog Masters ──
              {
                element: (
                  <PipelineLevelGuard
                    allowedLevels={[PIPELINE_LEVELS.BUSINESS]}
                    allowDuringOnboarding
                  />
                ),
                children: [
                  // Branch Operations Hub (Company Multi-Store Portal)
                  {
                    path: ROUTES.BRANCH_OPERATIONS_HUB,
                    element: (
                      <PermissionGuard
                        permissions={[
                          "bill:view",
                          "sale:view",
                          "purchase:view",
                          "branch:view",
                          "branch-cash:view",
                        ]}
                      >
                        <BranchOperationsHubPage />
                      </PermissionGuard>
                    ),
                  },

                  // Suppliers (Business HQ)
                  ...guardRouteList(supplierRoutes, "supplier"),

                  // Finance & Chart of Accounts
                  ...guardRouteList(financialPeriodRoutes, "financial-period"),
                  ...guardRouteList(journalVoucherRoutes, "journal-voucher"),
                  ...ledgerRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard
                        permissions={[
                          "ledger:view",
                          "account:view",
                          "account-group:view",
                          "account-balance:view",
                        ]}
                      >
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),
                  ...[
                    ROUTES.CHART_OF_ACCOUNTS,
                    ROUTES.ACCOUNTS,
                    ROUTES.CREATE_ACCOUNT,
                    ROUTES.ACCOUNT_DETAILS(),
                    ROUTES.EDIT_ACCOUNT(),
                    ROUTES.ACCOUNT_GROUPS,
                    ROUTES.CREATE_ACCOUNT_GROUP,
                    ROUTES.ACCOUNT_GROUP_DETAILS(),
                    ROUTES.EDIT_ACCOUNT_GROUP(),
                    ROUTES.ACCOUNT_BALANCES,
                  ].map((legacyPath) => ({
                    path: legacyPath,
                    element: <Navigate to={ROUTES.LEDGER} replace />,
                  })),
                  ...gstLedgerRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard permission="ledger:view">
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),
                  ...reportsRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard permission="report:view">
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),

                  // Corporate Treasury & Bank Management
                  ...guardRouteList(companyCashRoutes, "company-cash"),
                  ...guardRouteList(bankAccountRoutes, "bank-account"),
                  ...guardRouteList(fundTransferRoutes, "fund-transfer"),
                  ...guardRouteList(chequeRoutes, "cheque"),
                  ...bankTransactionRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard permission="bank-transaction:view">
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),
                ],
              },

              // ── Business Level Global Catalog Masters ──
              {
                element: (
                  <PipelineLevelGuard
                    allowedLevels={[PIPELINE_LEVELS.BUSINESS]}
                  />
                ),
                children: [
                  ...catalogRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard
                        permissions={[
                          "product:view",
                          "global-product:view",
                          "category:view",
                          "hsn:view",
                          "manufacturer:view",
                          "salt:view",
                          "uom:view",
                          "product-form:view",
                          "bank-master:view",
                        ]}
                      >
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),
                  ...globalProductRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard permission="global-product:view">
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),
                  ...guardRouteList(hsnMasterRoutes, "hsn"),
                  ...guardRouteList(manufacturerMasterRoutes, "manufacturer"),
                  ...guardRouteList(uomMasterRoutes, "uom"),
                  ...guardRouteList(categoryMasterRoutes, "category"),
                  ...guardRouteList(productFormMasterRoutes, "product-form"),
                  ...guardRouteList(saltMasterRoutes, "salt"),
                  ...guardRouteList(bankMasterRoutes, "bank-master"),
                ],
              },

              // ── Shared Business & Store Operational & Analytics Modules ──
              {
                element: (
                  <PipelineLevelGuard
                    allowedLevels={[
                      PIPELINE_LEVELS.BUSINESS,
                      PIPELINE_LEVELS.STORE,
                    ]}
                  />
                ),
                children: [
                  // Products, Customers, Staff & Clinical References
                  ...guardRouteList(workspaceProductRoutes, "product"),
                  ...guardRouteList(customerRoutes, "customer"),
                  ...guardRouteList(doctorRoutes, "doctor"),
                  ...guardRouteList(employeeRoutes, "employee"),

                  // Reports Hub (Business & Store View)
                  {
                    path: ROUTES.REPORTS_HUB,
                    element: (
                      <PermissionGuard permission="report:view">
                        <ReportsHubPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: "/reports/:category/:subReport",
                    element: (
                      <PermissionGuard permission="report:view">
                        <ReportsHubPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: "/reports/:reportKey",
                    element: (
                      <PermissionGuard permission="report:view">
                        <ReportsHubPage />
                      </PermissionGuard>
                    ),
                  },

                  // Branch Cash, Transfers & Counter Payments
                  ...guardRouteList(branchCashRoutes, "branch-cash"),
                  ...guardRouteList(bankDepositSlipRoutes, "bank-deposit-slip"),
                  ...guardRouteList(cashExchangeRoutes, "cash-exchange"),
                  ...guardRouteList(paymentQrRoutes, "payment-qr"),
                  ...guardRouteList(expenseRoutes, "expense"),
                  ...guardRouteList(salaryRoutes, "salary"),
                  ...cashTransactionRoutes.map((route) => ({
                    ...route,
                    element: (
                      <PermissionGuard permission="cash-transaction:view">
                        {route.element}
                      </PermissionGuard>
                    ),
                  })),

                  // Inventory & Stock
                  {
                    path: "/inventory",
                    element: <Navigate to="/inventory/stock-metrics" replace />,
                  },
                  {
                    path: "/inventory/stock-metrics",
                    element: (
                      <PermissionGuard
                        permissions={[
                          "stock:view",
                          "product:view",
                          "inventory:view",
                        ]}
                      >
                        <StockMetricsPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: "/inventory/stock-metrics/supplier-inventory",
                    element: (
                      <PermissionGuard
                        permissions={[
                          "stock:view",
                          "product:view",
                          "inventory:view",
                        ]}
                      >
                        <SupplierInventoryPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: "/stock-metrics",
                    element: <Navigate to="/inventory/stock-metrics" replace />,
                  },
                  {
                    path: "/inventory/expired-scrap",
                    element: (
                      <PermissionGuard
                        permissions={[
                          "stock:view",
                          "product:view",
                          "inventory:view",
                        ]}
                      >
                        <ExpiredScrapItemsPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: ROUTES.EXPIRED_SCRAP_ITEMS,
                    element: (
                      <PermissionGuard
                        permissions={[
                          "stock:view",
                          "product:view",
                          "inventory:view",
                        ]}
                      >
                        <ExpiredScrapItemsPage />
                      </PermissionGuard>
                    ),
                  },
                  {
                    path: "/inventory/transfer-orders",
                    element: <TransferOrdersPage />,
                  },
                  {
                    path: "/inventory/transfer-orders/create",
                    element: <CreateTransferOrderPage />,
                  },
                  {
                    path: "/inventory/transfer-orders/:id/edit",
                    element: <CreateTransferOrderPage />,
                  },

                  // Invoicing, Returns, Credit Notes & Purchases
                  ...guardRouteList(billingRoutes, "bill"),
                  ...guardRouteList(salesReturnRoutes, "sales-return"),
                  ...guardRouteList(
                    salesRoutes.filter(
                      (r) =>
                        r.path === ROUTES.CREDIT_NOTES ||
                        r.path === "/sales/credit-notes"
                    ),
                    "credit-note"
                  ),
                  ...guardRouteList(purchasesRoutes, "purchase"),

                  // Shifts & Closings
                  ...operationsRoutes,
                ],
              },

              // ── Store Level Only Routes (Branch Scope — Requires active branch selection) ──
              {
                element: <ActiveBranchGuard />,
                children: [
                  {
                    element: (
                      <PipelineLevelGuard
                        allowedLevels={[PIPELINE_LEVELS.STORE]}
                      />
                    ),
                    children: [
                      // Legacy Branch Operations Starter redirect
                      {
                        path: "/branch/operations",
                        element: <Navigate to={ROUTES.STORE_DASHBOARD} replace />,
                      },

                      // Branch → Company Cash Slips (Strictly Store scope: active branch sends directly to HQ)
                      ...guardRouteList(companyCashTransferSlipRoutes, "company-cash-transfer"),

                      // Marketplace Orders & Catalog
                      ...guardRouteList(
                        marketplaceStoreRoutes,
                        "marketplace-store"
                      ),
                      ...guardRouteList(
                        marketplaceProductRoutes,
                        "marketplace-product"
                      ),

                      // Sales POS Counter (Strictly requires active branch till/session)
                      ...guardRouteList(
                        salesRoutes.filter(
                          (r) =>
                            r.path !== ROUTES.CREDIT_NOTES &&
                            r.path !== "/sales/credit-notes"
                        ),
                        "pos"
                      ),
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // 404
  {
    path: ROUTES.NOT_FOUND,
    element: <NotFoundPage />,
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);

export default router;
