// src/layouts/app/components/sidebar/SidebarLevelIndicator.jsx
// Symmetric Two-Way Split Switcher (Business | ▾  and  Store | ▾):
// - Workspace level: Store tab disabled (must pick a Company first)
// - Business Major Button: opens /dashboard/business (remembers active branch when leaving Store)
// - Business Arrow (▾): opens ONLY Companies (+ distinct Workspace top option; Workspace clears remembered branch)
// - Selecting a Company switches cleanly and opens Store branch options
// - Store Major Button: jumps directly into the remembered branch without opening the dropdown (if stored), or opens branch list if none is stored
// - Store Arrow (▾): always opens the Branch selector (branches ONLY, no companies)

import { useState, useRef, useEffect, useMemo, useId } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Building2,
  Store,
  ChevronLeft,
  ChevronDown,
  Check,
  X,
  Layers,
} from "lucide-react";
import { API_STATUS, ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";
import {
  extractSidebarEntityId as getEntityId,
  saveSidebarRememberedBranch,
  readSidebarRememberedBranch,
  clearSidebarRememberedBranch,
} from "./sidebarBranchMemory";

const SPRING_TAB = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.8,
};

const PANEL_EASE = {
  duration: 0.2,
  ease: [0.23, 1, 0.32, 1],
};

const WORKSPACE_ONLY_PREFIXES = [
  "/companies",
  "/members",
  "/roles-permissions",
  "/access-control",
  "/subscription",
  "/catalog",
];

const isWorkspaceOnlyPath = (pathname = "") =>
  WORKSPACE_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

export const SidebarLevelIndicator = ({
  collapsed = false,
  onToggleCollapse,
  onExpand,
  onOpenChange,
  showClose = false,
  onClose,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pillLayoutId = `sidebar-level-pill-${instanceId}`;

  const {
    isBusinessLevel,
    isStoreLevel,
    canAscendToBusiness,
    canEnterStore,
    switchToBusiness,
    switchToStore,
    selectCompany,
  } = useNavigationPipeline();

  const { currentWorkspace } = useWorkspace();
  const {
    companies = [],
    currentCompany,
    getWorkspaceCompanies,
  } = useCompany();
  const {
    branches = [],
    workspaceBranches = [],
    currentBranch,
    getCompanyBranches,
    getWorkspaceBranches,
    getCompanyBranchesStatus,
    getWorkspaceBranchesStatus,
  } = useBranch();

  // openPanel: null | "company" | "store"
  const [openPanel, setOpenPanel] = useState(null);
  const [scopedCompanyId, setScopedCompanyId] = useState(null);
  const containerRef = useRef(null);
  // Prevents Store->Workspace 520ms transition window from re-saving cleared branch
  const workspaceClearingRef = useRef(false);

  const activeCompanyId = getEntityId(currentCompany);
  const activeBranchId = getEntityId(currentBranch);
  const isWorkspaceScope = isBusinessLevel && !activeCompanyId;
  const isStoreDisabled = !canEnterStore || isWorkspaceScope;

  const effectiveOpenPanel =
    openPanel === "store" && isStoreDisabled ? null : openPanel;
  const isDropdownOpen = effectiveOpenPanel !== null;

  useEffect(() => {
    onOpenChange?.(isDropdownOpen);
  }, [isDropdownOpen, onOpenChange]);

  useEscapeOverlay({
    id: "sidebar-level-dropdown",
    isOpen: isDropdownOpen,
    onClose: () => setOpenPanel(null),
  });

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenPanel(null);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isDropdownOpen]);

  // Keep sidebar tab's remembered branch synced while in Store level (external localStorage only)
  useEffect(() => {
    if (isWorkspaceScope) {
      workspaceClearingRef.current = false;
      return;
    }
    if (
      isStoreLevel &&
      currentBranch &&
      activeBranchId &&
      !workspaceClearingRef.current
    ) {
      saveSidebarRememberedBranch(
        currentBranch,
        activeCompanyId || currentBranch?.companyId,
      );
    }
  }, [
    isWorkspaceScope,
    isStoreLevel,
    currentBranch,
    activeBranchId,
    activeCompanyId,
  ]);

  const effectiveStoreCompanyId =
    scopedCompanyId ||
    activeCompanyId ||
    (companies.length === 1 ? getEntityId(companies[0]) : null);

  const hydrateCompanies = () => {
    if (!companies || companies.length === 0) {
      getWorkspaceCompanies?.().catch(() => null);
    }
  };

  const hydrateStores = (compId) => {
    if (compId) {
      getCompanyBranches?.(compId).catch(() => null);
    } else {
      getWorkspaceBranches?.().catch(() => null);
    }
  };

  // Deduplicated pool of branches
  const allBranchesPool = useMemo(() => {
    const map = new Map();
    for (const b of workspaceBranches || []) {
      const id = getEntityId(b);
      if (id) map.set(id, b);
    }
    for (const b of branches || []) {
      const id = getEntityId(b);
      if (id) map.set(id, b);
    }
    return Array.from(map.values());
  }, [workspaceBranches, branches]);

  // Company lookup
  const companyMap = useMemo(() => {
    const map = new Map();
    for (const c of companies || []) {
      const id = getEntityId(c);
      if (id) map.set(id, c);
    }
    return map;
  }, [companies]);

  // Clean companies list (no sort/search clutter)
  const companyList = useMemo(() => [...(companies || [])], [companies]);

  // Branches filtered by selected company (strictly branches only, no companies)
  const storeBranches = useMemo(() => {
    if (!effectiveStoreCompanyId) return allBranchesPool;
    return allBranchesPool.filter(
      (b) => getEntityId(b?.companyId) === String(effectiveStoreCompanyId),
    );
  }, [allBranchesPool, effectiveStoreCompanyId]);

  const isLoadingStores =
    (getCompanyBranchesStatus === API_STATUS.LOADING ||
      getWorkspaceBranchesStatus === API_STATUS.LOADING) &&
    storeBranches.length === 0;

  // Resolve remembered branch for the current active company (disabled/null at Workspace scope)
  const storedRemembered =
    !isStoreDisabled && activeCompanyId
      ? readSidebarRememberedBranch(activeCompanyId)
      : null;
  const storedRememberedId = getEntityId(storedRemembered);

  const resolvedRememberedBranch = useMemo(() => {
    if (isStoreDisabled || !activeCompanyId) return null;
    if (isStoreLevel && currentBranch && activeBranchId) {
      return currentBranch;
    }
    if (!storedRememberedId) return null;
    const matchedInCompany = storeBranches.find(
      (b) => getEntityId(b) === storedRememberedId,
    );
    if (matchedInCompany) return matchedInCompany;
    // If branches for this company are already loaded and didn't include storedId, don't force a stale branch
    if (storeBranches.length > 0) return null;
    return storedRemembered;
  }, [
    isStoreDisabled,
    activeCompanyId,
    isStoreLevel,
    currentBranch,
    activeBranchId,
    storedRememberedId,
    storeBranches,
    storedRemembered,
  ]);

  // Business Major Button -> Open Business Dashboard directly (while keeping active branch remembered for quick return)
  const handleBusinessPrimaryClick = () => {
    if (collapsed && onExpand) {
      onExpand();
      return;
    }
    if (!canAscendToBusiness) return;

    setOpenPanel(null);
    if (isStoreLevel) {
      workspaceClearingRef.current = false;
      if (currentBranch && activeBranchId) {
        saveSidebarRememberedBranch(
          currentBranch,
          activeCompanyId || currentBranch?.companyId,
        );
      }
      const targetCompany =
        scopedCompanyId && scopedCompanyId !== activeCompanyId
          ? companies.find((c) => getEntityId(c) === scopedCompanyId)
          : undefined;
      switchToBusiness({
        company: targetCompany,
        targetRoute: ROUTES.BUSINESS_DASHBOARD,
      });
    } else if (location.pathname !== ROUTES.BUSINESS_DASHBOARD) {
      navigate(ROUTES.BUSINESS_DASHBOARD);
    }
    onClose?.();
  };

  // Business Small Arrow (▾) -> Open ONLY Companies (+ Workspace top option)
  const handleToggleCompanyMenu = (e) => {
    e?.stopPropagation();
    if (collapsed && onExpand) {
      onExpand();
      return;
    }
    if (!canAscendToBusiness && !canEnterStore) return;

    if (effectiveOpenPanel === "company") {
      setOpenPanel(null);
      return;
    }
    hydrateCompanies();
    setOpenPanel("company");
  };

  // Store Major Button -> Jump directly to remembered branch if stored; otherwise open branch dropdown
  const handleStorePrimaryClick = () => {
    if (collapsed && onExpand) {
      onExpand();
      return;
    }
    if (isStoreDisabled) return;

    if (isStoreLevel) {
      setOpenPanel(null);
      if (location.pathname !== ROUTES.STORE_DASHBOARD) {
        navigate(ROUTES.STORE_DASHBOARD);
      }
      onClose?.();
      return;
    }

    if (resolvedRememberedBranch) {
      const branchCompId = getEntityId(resolvedRememberedBranch?.companyId);
      const resolvedCompany =
        (branchCompId && companyMap.get(branchCompId)) ||
        (activeCompanyId && companyMap.get(activeCompanyId)) ||
        currentCompany ||
        companies[0] ||
        null;

      setOpenPanel(null);
      workspaceClearingRef.current = false;
      saveSidebarRememberedBranch(
        resolvedRememberedBranch,
        getEntityId(resolvedCompany) || activeCompanyId,
      );
      switchToStore(resolvedRememberedBranch, { company: resolvedCompany });
      onClose?.();
      return;
    }

    const targetCompId =
      activeCompanyId ||
      (companies.length === 1 ? getEntityId(companies[0]) : null);
    setScopedCompanyId(targetCompId);
    hydrateStores(targetCompId);
    setOpenPanel((prev) => (prev === "store" ? null : "store"));
  };

  // Store Small Arrow (▾) -> Always toggles Branch selector dropdown (branches ONLY)
  const handleToggleStoreMenu = (e) => {
    e?.stopPropagation();
    if (collapsed && onExpand) {
      onExpand();
      return;
    }
    if (isStoreDisabled) return;

    if (effectiveOpenPanel === "store") {
      setOpenPanel(null);
      return;
    }
    const targetCompId =
      activeCompanyId ||
      (companies.length === 1 ? getEntityId(companies[0]) : null);
    setScopedCompanyId(targetCompId);
    hydrateStores(targetCompId);
    setOpenPanel("store");
  };

  // Selecting Top "Workspace" parent option -> clears remembered branch & returns to Workspace
  const handleSelectWorkspace = () => {
    workspaceClearingRef.current = true;
    clearSidebarRememberedBranch();
    setScopedCompanyId(null);
    setOpenPanel(null);
    if (isStoreLevel) {
      switchToBusiness({ company: null, targetRoute: ROUTES.BUSINESS_DASHBOARD });
    } else if (activeCompanyId) {
      selectCompany(null, {
        targetRoute:
          location.pathname !== ROUTES.BUSINESS_DASHBOARD
            ? ROUTES.BUSINESS_DASHBOARD
            : null,
      });
    } else if (location.pathname !== ROUTES.BUSINESS_DASHBOARD) {
      navigate(ROUTES.BUSINESS_DASHBOARD);
    }
    onClose?.();
  };

  // Selecting a Company -> switch to company (clearing any other company's stale branch) & open Store options
  const handleSelectCompany = (comp) => {
    const cid = getEntityId(comp);
    if (cid !== activeCompanyId) {
      workspaceClearingRef.current = isStoreLevel;
      clearSidebarRememberedBranch();
    } else {
      workspaceClearingRef.current = false;
    }

    setScopedCompanyId(cid);
    hydrateStores(cid);

    const nextRoute = isWorkspaceOnlyPath(location.pathname)
      ? ROUTES.BUSINESS_DASHBOARD
      : null;

    if (isStoreLevel) {
      switchToBusiness({ company: comp, targetRoute: ROUTES.BUSINESS_DASHBOARD });
    } else if (activeCompanyId !== cid) {
      selectCompany(comp, { targetRoute: nextRoute });
    } else if (nextRoute) {
      navigate(nextRoute);
    }

    if (canEnterStore) {
      setOpenPanel("store");
    } else {
      setOpenPanel(null);
      onClose?.();
    }
  };

  // Selecting a Branch -> remember in sidebar tab memory & switch to branch
  const handleSelectStore = (branch) => {
    const branchCompId = getEntityId(branch?.companyId);
    const resolvedCompany =
      (branchCompId && companyMap.get(branchCompId)) ||
      (effectiveStoreCompanyId && companyMap.get(effectiveStoreCompanyId)) ||
      currentCompany ||
      companies[0] ||
      null;

    workspaceClearingRef.current = false;
    saveSidebarRememberedBranch(
      branch,
      getEntityId(resolvedCompany) || effectiveStoreCompanyId || activeCompanyId,
    );
    setOpenPanel(null);
    switchToStore(branch, { company: resolvedCompany });
    onClose?.();
  };

  const titleText = isStoreLevel
    ? currentBranch?.name || "Store Branch"
    : activeCompanyId
      ? currentCompany?.name || "Company"
      : currentWorkspace?.name || "Workspace";

  const subText = isStoreLevel
    ? currentCompany?.name || "Branch Scope"
    : activeCompanyId
      ? "Company Scope"
      : "Workspace Level";

  const activeTabVisual =
    effectiveOpenPanel === "store"
      ? "store"
      : effectiveOpenPanel === "company"
        ? "business"
        : isStoreLevel
          ? "store"
          : "business";

  const storeDisabledTitle = !canEnterStore
    ? "Your role does not permit Store access"
    : "Select a company first from Business to open Store";

  const storeMajorTitle = isStoreDisabled
    ? storeDisabledTitle
    : isStoreLevel
      ? "Open Store Dashboard"
      : resolvedRememberedBranch?.name
        ? `Open ${resolvedRememberedBranch.name}`
        : "Choose Store Branch";

  if (collapsed) {
    return (
      <div className="flex h-13 shrink-0 items-center justify-center border-b border-border px-2">
        <button
          type="button"
          onClick={() => onExpand?.()}
          title={`${titleText} (${subText}) — Click to expand`}
          className={cn(
            "flex size-8.5 items-center justify-center rounded-lg border transition-colors cursor-pointer",
            isStoreLevel
              ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : isWorkspaceScope
                ? "bg-amber-500/12 border-amber-500/35 text-amber-600 dark:text-amber-400"
                : "bg-primary/10 border-primary/25 text-primary",
          )}
        >
          {isStoreLevel ? (
            <Store className="size-4" />
          ) : isWorkspaceScope ? (
            <Layers className="size-4" />
          ) : (
            <Building2 className="size-4" />
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col border-b border-border bg-surface/70 px-2.5 py-2.5 shrink-0"
    >
      {/* Top Active Context Strip */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={isStoreLevel ? handleToggleStoreMenu : handleToggleCompanyMenu}
          className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg px-1.5 py-1 hover:bg-surface-hover/80 transition-colors text-left cursor-pointer"
        >
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-200",
              isStoreLevel
                ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                : isWorkspaceScope
                  ? "bg-amber-500/12 border-amber-500/35 text-amber-600 dark:text-amber-400"
                  : "bg-primary/10 border-primary/25 text-primary",
            )}
          >
            {isStoreLevel ? (
              <Store className="size-4" />
            ) : isWorkspaceScope ? (
              <Layers className="size-4" />
            ) : (
              <Building2 className="size-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-text truncate leading-tight">
              {titleText}
            </div>
            <div
              className={cn(
                "text-[10px] font-semibold truncate mt-0.5",
                isWorkspaceScope
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-text-muted",
              )}
            >
              {subText}
            </div>
          </div>
        </button>

        {showClose && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition hover:bg-surface-hover hover:text-text"
          >
            <X className="size-4" />
          </button>
        ) : (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition hover:bg-surface-hover hover:text-text"
            >
              <ChevronLeft className="size-4" />
            </button>
          )
        )}
      </div>

      {/* Symmetric Split Segmented Bar: [ Business | ▾ ] + [ Store | ▾ ] */}
      <div
        role="tablist"
        aria-label="Workspace Level Switcher"
        className="mt-2.5 relative grid grid-cols-[1.12fr_1fr] gap-1 rounded-xl bg-surface-alt p-1 border border-border/80 shadow-2xs isolate overflow-hidden select-none"
      >
        {/* Tab 1: Split Business Button ([ Building2 Business | ▾ ]) */}
        <div
          className={cn(
            "relative flex items-center rounded-lg transition-colors duration-150 overflow-hidden",
            activeTabVisual === "business"
              ? "text-primary-contrast"
              : "text-text-muted hover:text-text",
          )}
        >
          {activeTabVisual === "business" && (
            <motion.div
              layoutId={pillLayoutId}
              transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TAB}
              className="absolute inset-0 bg-primary rounded-lg shadow-xs pointer-events-none z-0"
            />
          )}

          {/* Major Button: Opens Business Page Directly */}
          <motion.button
            type="button"
            role="tab"
            aria-selected={activeTabVisual === "business"}
            disabled={!canAscendToBusiness}
            whileTap={canAscendToBusiness ? { scale: 0.97 } : undefined}
            onClick={handleBusinessPrimaryClick}
            title="Open Business Dashboard"
            className={cn(
              "relative z-10 flex-1 min-w-0 flex items-center justify-center gap-1 py-1.5 pl-1.5 pr-1 text-[11px] font-semibold transition-colors",
              canAscendToBusiness
                ? "cursor-pointer"
                : "opacity-40 cursor-not-allowed",
            )}
          >
            <Building2 className="size-3.5 shrink-0" />
            <span className="truncate">Business</span>
          </motion.button>

          <span
            aria-hidden="true"
            className={cn(
              "relative z-10 w-px h-4 shrink-0 transition-colors",
              activeTabVisual === "business" ? "bg-white/25" : "bg-border",
            )}
          />

          {/* Minor Arrow Button: Opens ONLY Company Options (+ Workspace) */}
          <motion.button
            type="button"
            disabled={!canAscendToBusiness && !canEnterStore}
            whileTap={{ scale: 0.92 }}
            onClick={handleToggleCompanyMenu}
            aria-label="Open company options"
            aria-expanded={effectiveOpenPanel === "company"}
            title="Choose Workspace or Company"
            className={cn(
              "relative z-10 flex items-center justify-center w-6 h-full py-1.5 shrink-0 transition-colors",
              activeTabVisual === "business"
                ? "hover:bg-black/10"
                : "hover:bg-surface/60",
              canAscendToBusiness || canEnterStore
                ? "cursor-pointer"
                : "opacity-40 cursor-not-allowed",
            )}
          >
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200 ease-out",
                effectiveOpenPanel === "company" && "rotate-180",
              )}
            />
          </motion.button>
        </div>

        {/* Tab 2: Split Store Button ([ Store Store | ▾ ]) */}
        <div
          title={isStoreDisabled ? storeDisabledTitle : undefined}
          className={cn(
            "relative flex items-center rounded-lg transition-colors duration-150 overflow-hidden",
            isStoreDisabled
              ? "opacity-40 cursor-not-allowed text-text-muted"
              : activeTabVisual === "store"
                ? "text-white"
                : "text-text-muted hover:text-emerald-600 dark:hover:text-emerald-400",
          )}
        >
          {activeTabVisual === "store" && !isStoreDisabled && (
            <motion.div
              layoutId={pillLayoutId}
              transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TAB}
              className="absolute inset-0 bg-emerald-600 rounded-lg shadow-xs pointer-events-none z-0"
            />
          )}

          {/* Major Button: Directly opens remembered branch if saved, else opens dropdown */}
          <motion.button
            type="button"
            role="tab"
            aria-selected={activeTabVisual === "store" && !isStoreDisabled}
            disabled={isStoreDisabled}
            whileTap={!isStoreDisabled ? { scale: 0.97 } : undefined}
            onClick={handleStorePrimaryClick}
            title={storeMajorTitle}
            className={cn(
              "relative z-10 flex-1 min-w-0 flex items-center justify-center gap-1 py-1.5 pl-1.5 pr-1 text-[11px] font-semibold transition-colors",
              isStoreDisabled ? "cursor-not-allowed" : "cursor-pointer",
            )}
          >
            <Store className="size-3.5 shrink-0" />
            <span className="truncate">Store</span>
          </motion.button>

          <span
            aria-hidden="true"
            className={cn(
              "relative z-10 w-px h-4 shrink-0 transition-colors",
              activeTabVisual === "store" && !isStoreDisabled
                ? "bg-white/25"
                : "bg-border",
            )}
          />

          {/* Minor Arrow Button: Opens ONLY Branch List */}
          <motion.button
            type="button"
            disabled={isStoreDisabled}
            whileTap={!isStoreDisabled ? { scale: 0.92 } : undefined}
            onClick={handleToggleStoreMenu}
            aria-label="Choose store branch"
            aria-expanded={effectiveOpenPanel === "store"}
            title={isStoreDisabled ? storeDisabledTitle : "Choose Store Branch"}
            className={cn(
              "relative z-10 flex items-center justify-center w-6 h-full py-1.5 shrink-0 transition-colors",
              isStoreDisabled
                ? "cursor-not-allowed"
                : activeTabVisual === "store"
                  ? "hover:bg-black/10 cursor-pointer"
                  : "hover:bg-surface/60 cursor-pointer",
            )}
          >
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200 ease-out",
                effectiveOpenPanel === "store" && "rotate-180",
              )}
            />
          </motion.button>
        </div>
      </div>

      {/* Smooth Fluid Dropdown Panel */}
      <AnimatePresence>
        {isDropdownOpen && (
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translateY(-6px) scale(0.98)" }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, transform: "translateY(0px) scale(1)" }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translateY(-6px) scale(0.98)" }
            }
            transition={PANEL_EASE}
            className="mt-2 rounded-xl border border-border bg-surface p-2 shadow-lg overflow-hidden max-h-[calc(100dvh-150px)] overflow-y-auto"
          >
            <AnimatePresence mode="wait" initial={false}>
              {/* COMPANY DROPDOWN: Distinct Workspace top card + Companies list ONLY */}
              {effectiveOpenPanel === "company" ? (
                <motion.div
                  key="company-panel"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, transform: "translateX(-10px)" }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, transform: "translateX(0px)" }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, transform: "translateX(-10px)" }
                  }
                  transition={PANEL_EASE}
                  className="space-y-2"
                >
                  {/* Distinct Top Parent Option: WORKSPACE */}
                  <button
                    type="button"
                    onClick={handleSelectWorkspace}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer border",
                      isWorkspaceScope
                        ? "bg-gradient-to-r from-amber-500/18 via-amber-500/10 to-amber-500/5 border-amber-500/45 shadow-2xs"
                        : "bg-amber-500/[0.07] hover:bg-amber-500/14 border-amber-500/25",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-lg border",
                          isWorkspaceScope
                            ? "bg-amber-500 text-white border-amber-600 shadow-2xs"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
                        )}
                      >
                        <Layers className="size-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-text truncate">
                            {currentWorkspace?.name || "Workspace"}
                          </span>
                          <span className="shrink-0 rounded px-1 py-0.2 bg-amber-500/15 border border-amber-500/30 text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            Workspace
                          </span>
                        </div>
                        <div className="text-[10px] text-text-muted truncate">
                          Top level • All companies
                        </div>
                      </div>
                    </div>
                    {isWorkspaceScope && (
                      <Check className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                  </button>

                  {/* Companies Section (Strictly companies, zero branches) */}
                  <div className="space-y-1 border-t border-border/60 pt-1.5">
                    <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Companies
                    </div>

                    <div className="ml-1.5 pl-2 border-l border-border/70 space-y-0.5 max-h-48 overflow-y-auto">
                      {companyList.length === 0 ? (
                        <p className="px-2 py-2 text-[11px] text-text-muted">
                          No companies found.
                        </p>
                      ) : (
                        companyList.map((comp) => {
                          const cid = getEntityId(comp);
                          const isSelected = activeCompanyId === cid && !isWorkspaceScope;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => handleSelectCompany(comp)}
                              className={cn(
                                "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
                                isSelected
                                  ? "bg-primary/12 text-primary font-semibold"
                                  : "hover:bg-surface-hover text-text",
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Building2 className="size-3.5 shrink-0 opacity-80" />
                                <div className="min-w-0">
                                  <div className="truncate leading-tight">
                                    {comp.name}
                                  </div>
                                  {comp.code && (
                                    <div className="text-[10px] font-mono text-text-muted font-normal truncate">
                                      {comp.code}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {isSelected && (
                                <Check className="size-3.5 shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </motion.div>
              ) : (
                /* STORE DROPDOWN: Strictly Branches ONLY (No companies inside) */
                <motion.div
                  key="store-panel"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, transform: "translateX(10px)" }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, transform: "translateX(0px)" }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, transform: "translateX(10px)" }
                  }
                  transition={PANEL_EASE}
                  className="space-y-1.5"
                >
                  <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Select Branch
                  </div>

                  {isLoadingStores ? (
                    <div className="space-y-1 py-1">
                      <div className="h-8 rounded-lg bg-surface-alt animate-pulse" />
                      <div className="h-8 rounded-lg bg-surface-alt animate-pulse" />
                    </div>
                  ) : storeBranches.length === 0 ? (
                    <p className="px-2 py-2.5 text-[11px] text-text-muted text-center">
                      No branches available.
                    </p>
                  ) : (
                    <div className="space-y-0.5 max-h-56 overflow-y-auto">
                      {storeBranches.map((b) => {
                        const bid = getEntityId(b);
                        const isSelected =
                          (isStoreLevel && activeBranchId === bid) ||
                          (!isStoreLevel && storedRememberedId === bid);

                        return (
                          <button
                            key={bid}
                            type="button"
                            onClick={() => handleSelectStore(b)}
                            className={cn(
                              "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
                              isSelected
                                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold"
                                : "hover:bg-surface-hover text-text",
                            )}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <Store className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="truncate leading-tight">
                                  {b.name}
                                </div>
                                {(b.branchCode || b.code) && (
                                  <div className="text-[10px] font-mono text-text-muted font-normal truncate">
                                    {b.branchCode || b.code}
                                  </div>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="size-3.5 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SidebarLevelIndicator;
