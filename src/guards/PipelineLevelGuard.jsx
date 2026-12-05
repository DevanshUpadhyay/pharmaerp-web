// src/guards/PipelineLevelGuard.jsx
import { Navigate, Outlet, useLocation } from "react-router-dom";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { useSetupStatus } from "@/features/setup/hooks/useSetupStatus";
import usePermission from "@/hooks/usePermission";
import {
  useNavigationPipeline,
  PIPELINE_LEVELS,
  getPipelineDefaultRoute,
  reconcilePipelineLevel,
  normalizePipelineLevel,
} from "@/contexts/NavigationPipelineContext";
import AccessDeniedPage from "@/pages/AccessDeniedPage";

export const PipelineLevelGuard = ({
  allowedLevels = [],
  allowDuringOnboarding = false,
  children,
}) => {
  const location = useLocation();
  const { currentCompany } = useCompany();
  const { currentBranch } = useBranch();
  const { currentLevel } = useNavigationPipeline();
  const { isSetupComplete } = useSetupStatus();
  const {
    isLoaded,
    isOwner,
    allowedWorkLevels,
    workAccess,
    canWorkLevel,
  } = usePermission();

  if (!isLoaded) {
    return null;
  }

  if (
    allowDuringOnboarding &&
    !isSetupComplete &&
    canWorkLevel(PIPELINE_LEVELS.BUSINESS)
  ) {
    return children || <Outlet />;
  }

  const normalizedAllowedLevels = (allowedLevels || [])
    .map((lvl) => normalizePipelineLevel(lvl))
    .filter(Boolean);

  const hasActiveCompany = Boolean(currentCompany?._id || currentCompany?.id);
  const hasActiveBranch = Boolean(currentBranch?._id || currentBranch?.id);
  const enforcedLevels = !isOwner ? allowedWorkLevels : null;

  const effectiveLevel = reconcilePipelineLevel(currentLevel, {
    hasActiveCompany,
    hasActiveBranch,
  });

  const safeRedirect = getPipelineDefaultRoute(
    effectiveLevel,
    !isOwner ? workAccess : null,
  );

  // Check role's permitted work levels first
  if (
    normalizedAllowedLevels.length > 0 &&
    !isOwner &&
    !normalizedAllowedLevels.some((lvl) => canWorkLevel(lvl))
  ) {
    if (location.pathname === safeRedirect) {
      return (
        <AccessDeniedPage
          denialType="level"
          requiredLevels={normalizedAllowedLevels}
        />
      );
    }
    return <Navigate to={safeRedirect} replace state={{ from: location }} />;
  }

  // Enforce active level matching route guard
  if (
    normalizedAllowedLevels.length > 0 &&
    !normalizedAllowedLevels.includes(effectiveLevel)
  ) {
    const targetLevel =
      normalizedAllowedLevels[normalizedAllowedLevels.length - 1];

    if (
      targetLevel === PIPELINE_LEVELS.STORE &&
      (!hasActiveCompany || !hasActiveBranch)
    ) {
      if (location.pathname === safeRedirect) {
        return (
          <AccessDeniedPage
            denialType="context"
            requiredLevels={normalizedAllowedLevels}
            message="Please select an active store branch before opening a Store page."
          />
        );
      }
      return <Navigate to={safeRedirect} replace state={{ from: location }} />;
    }

    if (location.pathname === safeRedirect) {
      return (
        <AccessDeniedPage
          denialType="level"
          requiredLevels={normalizedAllowedLevels}
        />
      );
    }
    return <Navigate to={safeRedirect} replace state={{ from: location }} />;
  }

  // Fallback role check when guard doesn't specify explicit allowedLevels
  if (enforcedLevels && !enforcedLevels.includes(effectiveLevel)) {
    return <Navigate to={safeRedirect} replace state={{ from: location }} />;
  }

  return children || <Outlet />;
};

export default PipelineLevelGuard;
