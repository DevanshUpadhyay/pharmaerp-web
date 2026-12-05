// src/contexts/NavigationPipelineContext.jsx
// Option B Two-Level Context: "business" (Head Office) & "store" (Branch Counter), zero Work Modes

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import usePermission from "@/hooks/usePermission";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import { ContextSwitchLoader, uiToast } from "@/components/ui";
import { clampWorkLevelToAllowed } from "@/utils/workAccess";
import {
  PIPELINE_LEVELS,
  PIPELINE_STORAGE_KEYS,
  normalizePipelineLevel,
  getPipelineDefaultRoute,
  reconcilePipelineLevel,
  ROUTE_POLICY_RULES,
  resolveRoutePolicy,
  getLevelFromPathname,
  isRouteAllowedForPipeline,
  filterNavForCollapsedRail,
} from "./routePipelinePolicy";

export {
  PIPELINE_LEVELS,
  PIPELINE_STORAGE_KEYS,
  normalizePipelineLevel,
  getPipelineDefaultRoute,
  reconcilePipelineLevel,
  ROUTE_POLICY_RULES,
  resolveRoutePolicy,
  getLevelFromPathname,
  isRouteAllowedForPipeline,
  filterNavForCollapsedRail,
};

const NavigationPipelineContext = createContext(null);

const readStoredLevel = (fallbackPathname = "") => {
  try {
    const saved = localStorage.getItem(PIPELINE_STORAGE_KEYS.ACTIVE_LEVEL);
    const normalizedSaved = normalizePipelineLevel(saved);
    if (normalizedSaved) return normalizedSaved;
  } catch {
    // ignore storage errors
  }

  try {
    const savedBranchId = localStorage.getItem(
      PIPELINE_STORAGE_KEYS.ACTIVE_BRANCH_ID,
    );
    if (savedBranchId && savedBranchId !== "null" && savedBranchId !== "undefined") {
      return PIPELINE_LEVELS.STORE;
    }
  } catch {
    // ignore
  }

  return getLevelFromPathname(fallbackPathname) || PIPELINE_LEVELS.BUSINESS;
};

const safeSetStorage = (key, value) => {
  try {
    if (value) {
      localStorage.setItem(key, String(value));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
};

const safeRemoveStorage = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export const NavigationPipelineProvider = ({
  children,
  isSyncComplete = true,
}) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const transitionTimerRef = useRef(null);

  const {
    isLoaded: isPermissionsLoaded,
    isOwner,
    allowedWorkLevels,
    workAccess,
    canWorkLevel,
  } = usePermission();

  const { currentWorkspace } = useWorkspace();
  const {
    companies = [],
    currentCompany,
    setCurrentCompany,
    clearCurrentCompany,
  } = useCompany();
  const {
    branches = [],
    currentBranch,
    setCurrentBranch,
    clearCurrentBranch,
    getCompanyBranches,
  } = useBranch();

  const [transitionState, setTransitionState] = useState({
    isOpen: false,
    from: "",
    to: "",
    level: PIPELINE_LEVELS.BUSINESS,
    actionType: "elevate",
  });

  const [rawLevel, setRawLevel] = useState(() =>
    readStoredLevel(location.pathname),
  );

  // Sync rawLevel once AppLayout completes async boot hydration
  useEffect(() => {
    if (!isSyncComplete) return;
    setRawLevel(readStoredLevel(location.pathname));
  }, [isSyncComplete, location.pathname]);

  // Effective level clamped to user's permitted work levels & active context
  const currentLevel = useMemo(() => {
    const enforcedLevels =
      isPermissionsLoaded && !isOwner ? allowedWorkLevels : null;
    const roleClamped =
      Array.isArray(enforcedLevels) && enforcedLevels.length > 0
        ? clampWorkLevelToAllowed(rawLevel, enforcedLevels)
        : normalizePipelineLevel(rawLevel) || PIPELINE_LEVELS.BUSINESS;

    if (!isSyncComplete) return roleClamped;

    return reconcilePipelineLevel(roleClamped, {
      hasActiveCompany: Boolean(currentCompany?._id || currentCompany?.id),
      hasActiveBranch: Boolean(currentBranch?._id || currentBranch?.id),
    });
  }, [
    rawLevel,
    isPermissionsLoaded,
    isOwner,
    allowedWorkLevels,
    isSyncComplete,
    currentCompany,
    currentBranch,
  ]);

  const setLevel = useCallback(
    (nextLevel) => {
      const safe =
        normalizePipelineLevel(nextLevel) || PIPELINE_LEVELS.BUSINESS;
      const clamped =
        isPermissionsLoaded && !isOwner && Array.isArray(allowedWorkLevels)
          ? clampWorkLevelToAllowed(safe, allowedWorkLevels)
          : safe;

      setRawLevel(clamped);
      safeSetStorage(PIPELINE_STORAGE_KEYS.ACTIVE_LEVEL, clamped);
    },
    [isPermissionsLoaded, isOwner, allowedWorkLevels],
  );

  const triggerTransition = useCallback((from, to, level, actionType = "elevate", onDone) => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }

    setTransitionState({
      isOpen: true,
      from,
      to,
      level,
      actionType,
    });

    transitionTimerRef.current = setTimeout(() => {
      if (typeof onDone === "function") onDone();
      setTransitionState((prev) => ({ ...prev, isOpen: false }));
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  /**
   * Switch UP to Business (Head Office) Level.
   * Clears active store branch; preserves single company when companies.length === 1.
   */
  const switchToBusiness = useCallback(
    ({ company = undefined, targetRoute = null } = {}) => {
      if (isPermissionsLoaded && !canWorkLevel(PIPELINE_LEVELS.BUSINESS)) {
        uiToast.error("Your role does not permit Business level access.");
        return;
      }

      const from = currentBranch?.name || "Store Counter";
      const targetCompany =
        company === null
          ? (companies.length === 1 ? companies[0] : null)
          : company ||
            (companies.length === 1 ? companies[0] : currentCompany) ||
            null;
      const to =
        targetCompany?.name ||
        (companies.length > 1 ? "All Companies" : currentWorkspace?.name) ||
        "Business HQ";

      const targetPath =
        targetRoute ||
        getPipelineDefaultRoute(
          PIPELINE_LEVELS.BUSINESS,
          !isOwner ? workAccess : null,
        );

      triggerTransition(
        from,
        to,
        PIPELINE_LEVELS.BUSINESS,
        "elevate",
        () => {
          clearCurrentBranch();
          safeRemoveStorage(PIPELINE_STORAGE_KEYS.ACTIVE_BRANCH_ID);

          if (targetCompany) {
            setCurrentCompany(targetCompany);
            safeSetStorage(
              PIPELINE_STORAGE_KEYS.ACTIVE_COMPANY_ID,
              targetCompany._id || targetCompany.id,
            );
          } else {
            clearCurrentCompany();
            safeRemoveStorage(PIPELINE_STORAGE_KEYS.ACTIVE_COMPANY_ID);
          }

          setRawLevel(PIPELINE_LEVELS.BUSINESS);
          safeSetStorage(
            PIPELINE_STORAGE_KEYS.ACTIVE_LEVEL,
            PIPELINE_LEVELS.BUSINESS,
          );
          dispatch({ type: "APP/RESET_STATE" });
          navigate(targetPath);
        },
      );
    },
    [
      isPermissionsLoaded,
      canWorkLevel,
      currentBranch,
      companies,
      currentCompany,
      currentWorkspace,
      isOwner,
      workAccess,
      triggerTransition,
      clearCurrentBranch,
      setCurrentCompany,
      clearCurrentCompany,
      dispatch,
      navigate,
    ],
  );

  /**
   * Switch INTO Store (Branch Counter) Level.
   * Sets active Company + Branch and navigates directly to /dashboard/store (or targetRoute).
   */
  const switchToStore = useCallback(
    async (branch = null, { company = null, targetRoute = null } = {}) => {
      if (isPermissionsLoaded && !canWorkLevel(PIPELINE_LEVELS.STORE)) {
        uiToast.error("Your role does not permit Store level access.");
        return;
      }

      let resolvedBranch = branch || currentBranch || branches?.[0] || null;
      let resolvedCompany = company || currentCompany || companies?.[0] || null;

      // If no branch in current list yet, try loading branches for resolvedCompany
      if (!resolvedBranch && resolvedCompany && typeof getCompanyBranches === "function") {
        const compId = resolvedCompany._id || resolvedCompany.id;
        const fetched = await getCompanyBranches(compId).catch(() => []);
        const list = Array.isArray(fetched) ? fetched : fetched?.data || [];
        resolvedBranch = list[0] || null;
      }

      if (!resolvedBranch) {
        uiToast.error("Select or create a store branch before entering Store mode.");
        return;
      }

      const branchCompanyId =
        resolvedBranch?.companyId?._id || resolvedBranch?.companyId || null;
      if (
        branchCompanyId &&
        String(resolvedCompany?._id || resolvedCompany?.id || "") !==
          String(branchCompanyId)
      ) {
        const matchedCompany = companies.find(
          (c) => String(c._id || c.id) === String(branchCompanyId),
        );
        if (matchedCompany) resolvedCompany = matchedCompany;
      }

      const from = currentCompany?.name || currentWorkspace?.name || "Business HQ";
      const to = resolvedBranch?.name || "Store Counter";
      const targetPath =
        targetRoute ||
        getPipelineDefaultRoute(
          PIPELINE_LEVELS.STORE,
          !isOwner ? workAccess : null,
        );

      triggerTransition(from, to, PIPELINE_LEVELS.STORE, "descend", () => {
        if (resolvedCompany) {
          setCurrentCompany(resolvedCompany);
          safeSetStorage(
            PIPELINE_STORAGE_KEYS.ACTIVE_COMPANY_ID,
            resolvedCompany._id || resolvedCompany.id,
          );
        }
        setCurrentBranch(resolvedBranch);
        safeSetStorage(
          PIPELINE_STORAGE_KEYS.ACTIVE_BRANCH_ID,
          resolvedBranch._id || resolvedBranch.id,
        );
        setRawLevel(PIPELINE_LEVELS.STORE);
        safeSetStorage(PIPELINE_STORAGE_KEYS.ACTIVE_LEVEL, PIPELINE_LEVELS.STORE);
        dispatch({ type: "APP/RESET_STATE" });
        navigate(targetPath);
      });
    },
    [
      isPermissionsLoaded,
      canWorkLevel,
      currentBranch,
      branches,
      currentCompany,
      companies,
      getCompanyBranches,
      currentWorkspace,
      isOwner,
      workAccess,
      triggerTransition,
      setCurrentCompany,
      setCurrentBranch,
      dispatch,
      navigate,
    ],
  );

  /**
   * Select a company filter/scope inside Business level ("All Companies" = null).
   */
  const selectCompany = useCallback(
    (companyOrNull = null) => {
      if (companyOrNull) {
        const id = companyOrNull._id || companyOrNull.id;
        setCurrentCompany(companyOrNull);
        safeSetStorage(PIPELINE_STORAGE_KEYS.ACTIVE_COMPANY_ID, id);
      } else {
        clearCurrentCompany();
        safeRemoveStorage(PIPELINE_STORAGE_KEYS.ACTIVE_COMPANY_ID);
      }
      dispatch({ type: "APP/RESET_STATE" });
    },
    [setCurrentCompany, clearCurrentCompany, dispatch],
  );

  const canAscendToBusiness = isPermissionsLoaded
    ? isOwner || Boolean(canWorkLevel(PIPELINE_LEVELS.BUSINESS))
    : true;

  const canEnterStore = isPermissionsLoaded
    ? isOwner || Boolean(canWorkLevel(PIPELINE_LEVELS.STORE))
    : true;

  const value = useMemo(
    () => ({
      currentLevel,
      setLevel,
      isBusinessLevel: currentLevel === PIPELINE_LEVELS.BUSINESS,
      isStoreLevel: currentLevel === PIPELINE_LEVELS.STORE,

      canAscendToBusiness,
      canEnterStore,
      allowedWorkLevels,

      switchToBusiness,
      switchToStore,
      ascendToBusiness: switchToBusiness,
      enterStore: switchToStore,
      selectCompany,
      triggerTransition,
      transitionState,
    }),
    [
      currentLevel,
      setLevel,
      canAscendToBusiness,
      canEnterStore,
      allowedWorkLevels,
      switchToBusiness,
      switchToStore,
      selectCompany,
      triggerTransition,
      transitionState,
    ],
  );

  return (
    <NavigationPipelineContext.Provider value={value}>
      {children}
      <ContextSwitchLoader
        isOpen={transitionState.isOpen}
        from={transitionState.from}
        to={transitionState.to}
        level={transitionState.level}
        actionType={transitionState.actionType}
      />
    </NavigationPipelineContext.Provider>
  );
};

export const useNavigationPipeline = () => {
  const context = useContext(NavigationPipelineContext);
  if (!context) {
    throw new Error(
      "useNavigationPipeline must be used within a NavigationPipelineProvider",
    );
  }
  return context;
};

export default NavigationPipelineContext;
