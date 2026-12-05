// src/guards/PermissionGuard.jsx

import { Outlet, Navigate, useLocation } from "react-router-dom";
import usePermission from "@/hooks/usePermission";
import {
  useNavigationPipeline,
  getPipelineDefaultRoute,
} from "@/contexts/NavigationPipelineContext";
import { ROUTES } from "@/constants";

const PermissionGuard = ({
  permission,
  permissions,
  requiredWorkLevel = null,
  requireOwner = false,
  fallback,
  children,
}) => {
  const location = useLocation();
  const {
    can,
    canAny,
    canWorkLevel,
    isOwner,
    isLoaded,
    workAccess,
  } = usePermission();
  const { currentLevel } = useNavigationPipeline();

  if (!isLoaded) {
    return null;
  }

  let hasAccess = true;

  if (requireOwner) {
    hasAccess = Boolean(isOwner);
  } else if (requiredWorkLevel && !canWorkLevel(requiredWorkLevel)) {
    hasAccess = false;
  } else if (permissions?.length) {
    hasAccess = canAny(permissions);
  } else if (permission) {
    hasAccess = can(permission);
  }

  if (!hasAccess) {
    const safeTarget =
      getPipelineDefaultRoute(
        workAccess?.highestWorkLevel || currentLevel,
        !isOwner ? workAccess : null,
      ) || ROUTES.DASHBOARD;

    if (location.pathname === safeTarget && fallback) {
      return fallback;
    }

    return (
      fallback || (
        <Navigate
          to={safeTarget}
          replace
          state={{ unauthorizedPermission: true }}
        />
      )
    );
  }

  return children || <Outlet />;
};

export default PermissionGuard;
