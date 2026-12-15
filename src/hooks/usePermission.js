// src/hooks/usePermission.js

import { useMemo, useCallback } from "react";
import { useSelector } from "react-redux";
import {
  selectMyAccess,
  selectMyPermissions,
  selectIsWorkspaceOwner,
  selectIsAccessLoaded,
  selectMyWorkAccess,
  selectAllowedWorkLevels,
  selectHighestWorkLevel,
} from "@/features/access-control/store/accessControlSelector";
import {
  WORK_LEVELS,
  resolveMyWorkAccess,
  isWorkLevelAllowed,
} from "@/utils/workAccess";

const usePermission = () => {
  const myAccess = useSelector(selectMyAccess);
  const permissions = useSelector(selectMyPermissions);
  const isOwner = useSelector(selectIsWorkspaceOwner);
  const isLoaded = useSelector(selectIsAccessLoaded);
  const selectorWorkAccess = useSelector(selectMyWorkAccess);
  const selectorAllowedLevels = useSelector(selectAllowedWorkLevels);
  const selectorHighestLevel = useSelector(selectHighestWorkLevel);

  const permissionSet = useMemo(() => {
    return new Set(permissions || []);
  }, [permissions]);

  const workAccess = useMemo(() => {
    if (selectorWorkAccess) return selectorWorkAccess;
    return resolveMyWorkAccess(myAccess, { isOwner });
  }, [selectorWorkAccess, myAccess, isOwner]);

  const allowedWorkLevels = useMemo(() => {
    if (isOwner) return [WORK_LEVELS.BUSINESS, WORK_LEVELS.STORE];
    if (selectorAllowedLevels?.length) return selectorAllowedLevels;
    return workAccess?.allowedWorkLevels || [];
  }, [isOwner, selectorAllowedLevels, workAccess]);

  const highestWorkLevel = useMemo(() => {
    if (isOwner) return WORK_LEVELS.BUSINESS;
    return selectorHighestLevel || workAccess?.highestWorkLevel || null;
  }, [isOwner, selectorHighestLevel, workAccess]);

  const can = useCallback(
    (permission) => {
      if (isOwner) return true;
      if (!permission) return false;
      if (permissionSet.has("*")) return true;
      return permissionSet.has(permission);
    },
    [isOwner, permissionSet],
  );

  const canAny = useCallback(
    (requiredList = []) => {
      if (isOwner) return true;
      if (permissionSet.has("*")) return true;
      if (!Array.isArray(requiredList) || requiredList.length === 0) {
        return false;
      }
      return requiredList.some((perm) => permissionSet.has(perm));
    },
    [isOwner, permissionSet],
  );

  const canAll = useCallback(
    (requiredList = []) => {
      if (isOwner) return true;
      if (permissionSet.has("*")) return true;
      if (!Array.isArray(requiredList) || requiredList.length === 0) {
        return false;
      }
      return requiredList.every((perm) => permissionSet.has(perm));
    },
    [isOwner, permissionSet],
  );

  const canWorkLevel = useCallback(
    (level) => {
      if (isOwner) return true;
      if (!workAccess) return false;
      return isWorkLevelAllowed(workAccess, level);
    },
    [isOwner, workAccess],
  );

  return {
    can,
    canAny,
    canAll,
    canWorkLevel,
    isOwner,
    isLoaded,
    myAccess,
    permissionSet,
    workAccess,
    allowedWorkLevels,
    highestWorkLevel,
  };
};

export default usePermission;
