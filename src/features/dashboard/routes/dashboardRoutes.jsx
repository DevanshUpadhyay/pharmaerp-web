import { Navigate } from "react-router-dom";
import { ROUTES } from "@/constants";
import { RouteErrorBoundary } from "@/components/shared/RouteErrorBoundary";

import {
  MainDashboardPage,
  BusinessDashboardPage,
  StoreDashboardPage,
} from "../pages";

const dashboardRoutes = [
  {
    path: ROUTES.DASHBOARD,
    element: <MainDashboardPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: ROUTES.BUSINESS_DASHBOARD,
    element: <BusinessDashboardPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: ROUTES.STORE_DASHBOARD,
    element: <StoreDashboardPage />,
    errorElement: <RouteErrorBoundary />,
  },
  // Legacy dashboard URL aliases -> seamlessly redirect to Option B dashboards
  {
    path: ROUTES.WORKSPACE_DASHBOARD,
    element: <Navigate to={ROUTES.BUSINESS_DASHBOARD} replace />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: ROUTES.COMPANY_DASHBOARD,
    element: <Navigate to={ROUTES.BUSINESS_DASHBOARD} replace />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: ROUTES.BRANCH_DASHBOARD,
    element: <Navigate to={ROUTES.STORE_DASHBOARD} replace />,
    errorElement: <RouteErrorBoundary />,
  },
];

export default dashboardRoutes;
