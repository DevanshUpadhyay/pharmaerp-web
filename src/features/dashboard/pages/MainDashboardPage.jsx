// src/features/dashboard/pages/MainDashboardPage.jsx

import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { uiToast } from "@/components/ui";

import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import BusinessDashboardPage from "./BusinessDashboardPage";
import StoreDashboardPage from "./StoreDashboardPage";

export const MainDashboardPage = (props) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isStoreLevel } = useNavigationPipeline();

  const currentCompany = useSelector((state) => state.company?.currentCompany);
  const currentBranch = useSelector((state) => state.branch?.currentBranch);

  useEffect(() => {
    if (location.state?.unauthorizedContext) {
      const ctx = location.state.unauthorizedContext;
      uiToast.error(
        "Access Denied",
        `You need an active ${ctx} to access that page.`,
      );

      const state = { ...location.state };
      delete state.unauthorizedContext;
      navigate(location.pathname, { replace: true, state });
    } else if (location.state?.unauthorizedPermission) {
      uiToast.error(
        "Access Denied",
        "You don't have permission to view that page.",
      );

      const state = { ...location.state };
      delete state.unauthorizedPermission;
      navigate(location.pathname, { replace: true, state });
    }
  }, [location, navigate]);

  if (isStoreLevel) {
    const branchKey = currentBranch?._id || currentBranch?.id || "store";
    return <StoreDashboardPage key={`store-dash-${branchKey}`} {...props} />;
  }

  const compKey = currentCompany?._id || currentCompany?.id || "all";
  return (
    <BusinessDashboardPage key={`business-dash-${compKey}`} {...props} />
  );
};

export default MainDashboardPage;
