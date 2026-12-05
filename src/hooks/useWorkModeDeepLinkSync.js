// src/hooks/useWorkModeDeepLinkSync.js
// Enforces Two-Level ("business" | "store") and role work-level boundaries on navigation

import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useNavigationPipeline,
  isRouteAllowedForPipeline,
} from "@/contexts/NavigationPipelineContext";
import usePermission from "@/hooks/usePermission";
import { useSetupStatus } from "@/features/setup/hooks/useSetupStatus";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { shouldDeferDeepLinkEvaluation } from "@/layouts/app/bootContextPolicy";

/**
 * Enforces active work level (Business vs Store) & role access boundaries on URL changes.
 */
export const useWorkModeDeepLinkSync = ({ isSyncComplete = true } = {}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentLevel } = useNavigationPipeline();
  const {
    isLoaded: isPermissionsLoaded,
    isOwner,
    allowedWorkLevels,
  } = usePermission();
  const { currentWorkspace } = useWorkspace();
  const { currentCompany } = useCompany();
  const { currentBranch } = useBranch();
  const {
    isSetupComplete,
    companyCompleted,
    setupStatus,
    isLoading: isSetupLoading,
  } = useSetupStatus();

  useEffect(() => {
    const workspaceId = currentWorkspace?._id || currentWorkspace?.id || null;

    if (
      !isPermissionsLoaded ||
      shouldDeferDeepLinkEvaluation({
        isSyncComplete,
        isSetupLoading,
        workspaceId,
        setupStatus,
      })
    ) {
      return;
    }

    const evaluation = isRouteAllowedForPipeline(location.pathname, {
      currentLevel,
      isSetupComplete,
      companyCompleted,
      hasActiveCompany: Boolean(currentCompany?._id || currentCompany?.id),
      hasActiveBranch: Boolean(currentBranch?._id || currentBranch?.id),
      allowedWorkLevels: !isOwner ? allowedWorkLevels : null,
    });

    if (
      !evaluation.allowed &&
      evaluation.redirectTo &&
      evaluation.redirectTo !== location.pathname
    ) {
      navigate(evaluation.redirectTo, { replace: true });
    }
  }, [
    isSyncComplete,
    isSetupLoading,
    setupStatus,
    isSetupComplete,
    companyCompleted,
    isPermissionsLoaded,
    isOwner,
    allowedWorkLevels,
    location.pathname,
    currentLevel,
    currentWorkspace,
    currentCompany,
    currentBranch,
    navigate,
  ]);
};

export default useWorkModeDeepLinkSync;
