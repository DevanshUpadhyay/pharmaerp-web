import { useEffect, useRef } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import useCompany from "@/features/company/hooks/useCompany";
import { useSetupStatus } from "@/features/setup/hooks/useSetupStatus";
import {
  useNavigationPipeline,
  PIPELINE_LEVELS,
  reconcilePipelineLevel,
  getPipelineDefaultRoute,
} from "@/contexts/NavigationPipelineContext";
import PremiumAppLoader from "@/layouts/app/components/loader/PremiumAppLoader";
import { AnimatePresence } from "framer-motion";

export const ActiveCompanyGuard = ({ children }) => {
  const location = useLocation();
  const { companies, currentCompany, isLoading, setCurrentCompany } = useCompany();
  const { isSetupComplete } = useSetupStatus();
  const { currentLevel } = useNavigationPipeline();
  const hydratedRef = useRef(false);

  // Auto-hydrate single company cleanly
  useEffect(() => {
    if (!currentCompany && companies.length === 1 && !hydratedRef.current) {
      hydratedRef.current = true;
      setCurrentCompany(companies[0]);
    }
  }, [currentCompany, companies, setCurrentCompany]);

  if (isLoading && !currentCompany && companies.length === 0) {
    return (
      <AnimatePresence mode="wait">
        <PremiumAppLoader key="loader" message="Verifying company context..." />
      </AnimatePresence>
    );
  }

  // On Business level with multi-company, "All Companies" (null currentCompany) is valid
  if (currentLevel === PIPELINE_LEVELS.BUSINESS) {
    return children || <Outlet />;
  }

  if (!currentCompany && companies.length === 1) {
    return (
      <AnimatePresence mode="wait">
        <PremiumAppLoader key="loader" message="Selecting active company..." />
      </AnimatePresence>
    );
  }

  if (!currentCompany) {
    const safeLevel = reconcilePipelineLevel(currentLevel, {
      hasActiveCompany: false,
      hasActiveBranch: false,
    });
    const fallbackRoute = isSetupComplete
      ? getPipelineDefaultRoute(safeLevel)
      : "/setup";
    return (
      <Navigate
        to={fallbackRoute}
        replace
        state={{ from: location, unauthorizedContext: "company" }}
      />
    );
  }

  return children || <Outlet />;
};

export default ActiveCompanyGuard;
