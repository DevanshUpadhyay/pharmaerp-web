import { Navigate, Outlet, useLocation } from "react-router-dom";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import usePermission from "@/hooks/usePermission";
import {
  useNavigationPipeline,
  PIPELINE_LEVELS,
  reconcilePipelineLevel,
  getPipelineDefaultRoute,
} from "@/contexts/NavigationPipelineContext";
import PremiumAppLoader from "@/layouts/app/components/loader/PremiumAppLoader";
import AccessDeniedPage from "@/pages/AccessDeniedPage";
import { AnimatePresence } from "framer-motion";

export const ActiveBranchGuard = ({ children }) => {
  const location = useLocation();
  const { currentCompany } = useCompany();
  const { currentBranch, isLoading } = useBranch();
  const { currentLevel } = useNavigationPipeline();
  const { isOwner, workAccess } = usePermission();

  if (isLoading) {
    return (
      <AnimatePresence mode="wait">
        <PremiumAppLoader key="loader" message="Verifying store branch access..." />
      </AnimatePresence>
    );
  }

  if (!currentBranch) {
    const safeLevel = reconcilePipelineLevel(currentLevel, {
      hasActiveCompany: Boolean(currentCompany?._id || currentCompany?.id),
      hasActiveBranch: false,
    });
    const fallbackRoute = getPipelineDefaultRoute(
      safeLevel,
      !isOwner ? workAccess : null,
    );
    if (location.pathname === fallbackRoute) {
      return (
        <AccessDeniedPage
          denialType="context"
          requiredLevels={[PIPELINE_LEVELS.STORE]}
          message="Please select an active store branch before opening a Store page."
        />
      );
    }
    return (
      <Navigate
        to={fallbackRoute}
        replace
        state={{ from: location, unauthorizedContext: "branch" }}
      />
    );
  }

  return children || <Outlet />;
};

export default ActiveBranchGuard;
