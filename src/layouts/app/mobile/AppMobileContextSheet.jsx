// src/layouts/app/mobile/AppMobileContextSheet.jsx
// Option B Two-Level Mobile Context Switcher: Business HQ <-> Store Counter

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  FiX,
  FiBriefcase,
  FiMapPin,
  FiCheck,
  FiChevronRight,
  FiLayers,
} from "react-icons/fi";
import { ROUTES } from "@/constants";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { UITabs } from "@/components/ui";
import useUser from "@/features/user/hooks/useUser";
import { usePermission } from "@/hooks";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import {
  extractSidebarEntityId,
  saveSidebarRememberedBranch,
  readSidebarRememberedBranch,
  clearSidebarRememberedBranch,
} from "../components/sidebar/sidebarBranchMemory";

const AppMobileContextSheetContent = ({ onClose }) => {
  const prefersReducedMotion = useReducedMotion();
  const { updateActiveContext } = useUser();
  const { isOwner, canWorkLevel } = usePermission();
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
  } = useBranch();
  const {
    isStoreLevel,
    switchToBusiness,
    switchToStore,
    selectCompany,
  } = useNavigationPipeline();

  const canBusiness = isOwner || canWorkLevel("business");
  const canStore = isOwner || canWorkLevel("store");

  const [activeTab, setActiveTab] = useState(
    () => (!canBusiness || isStoreLevel ? "store" : "business"),
  );
  const [scopedCompanyId, setScopedCompanyId] = useState(
    () =>
      currentCompany?._id ||
      currentCompany?.id ||
      (companies.length === 1 ? companies[0]?._id || companies[0]?.id : null),
  );

  useEffect(() => {
    getWorkspaceCompanies?.().catch(() => null);
    getWorkspaceBranches?.().catch(() => null);
    if (currentCompany?._id) {
      getCompanyBranches?.(currentCompany._id).catch(() => null);
    }
  }, [
    currentCompany?._id,
    getWorkspaceCompanies,
    getCompanyBranches,
    getWorkspaceBranches,
  ]);

  const activeCompanyId = extractSidebarEntityId(currentCompany);
  const hasScopedOrActiveCompany = Boolean(scopedCompanyId || activeCompanyId);
  const isStoreDisabled = !canStore || (!isStoreLevel && !hasScopedOrActiveCompany);

  const companyList = [...(companies || [])];
  const activeStoreFilterId =
    scopedCompanyId ||
    activeCompanyId ||
    (companies.length === 1 ? companies[0]?._id || companies[0]?.id : null);
  const rawStoresPool =
    workspaceBranches.length >= branches.length ? workspaceBranches : branches;
  const availableStores = !activeStoreFilterId
    ? rawStoresPool
    : rawStoresPool.filter(
        (b) =>
          String(b?.companyId?._id || b?.companyId || "") ===
          String(activeStoreFilterId),
      );

  const handleSelectCompany = async (compOrNull) => {
    if (!canBusiness) return;
    if (!compOrNull) {
      clearSidebarRememberedBranch();
      setScopedCompanyId(null);
      if (isStoreLevel) {
        switchToBusiness({ company: null, targetRoute: ROUTES.BUSINESS_DASHBOARD });
      } else if (activeCompanyId) {
        selectCompany(null, { targetRoute: ROUTES.BUSINESS_DASHBOARD });
      }
      if (currentWorkspace?._id) {
        await updateActiveContext({
          workspaceId: currentWorkspace._id,
          companyId: null,
          branchId: null,
        }).catch(() => null);
      }
      onClose();
      return;
    }

    const cid = compOrNull?._id || compOrNull?.id;
    const prevRemembered = readSidebarRememberedBranch(activeCompanyId);
    const prevCompId = extractSidebarEntityId(prevRemembered?.companyId);
    if (prevCompId && prevCompId !== String(cid || "")) {
      clearSidebarRememberedBranch();
    }

    setScopedCompanyId(cid);
    if (isStoreLevel) {
      switchToBusiness({ company: compOrNull });
    } else if (String(activeCompanyId || "") !== String(cid || "")) {
      selectCompany(compOrNull);
    }
    getCompanyBranches?.(cid).catch(() => null);
    if (currentWorkspace?._id) {
      updateActiveContext({
        workspaceId: currentWorkspace._id,
        companyId: cid,
        branchId: null,
      }).catch(() => null);
    }
    if (canStore) {
      setActiveTab("store");
    } else {
      onClose();
    }
  };

  const handleSelectStore = async (branch) => {
    if (!canStore || !hasScopedOrActiveCompany) return;
    const targetCompanyId =
      branch.companyId?._id ||
      branch.companyId ||
      activeCompanyId ||
      scopedCompanyId ||
      null;
    saveSidebarRememberedBranch(branch, targetCompanyId);
    if (currentWorkspace?._id) {
      await updateActiveContext({
        workspaceId: currentWorkspace._id,
        companyId: targetCompanyId,
        branchId: branch._id || branch.id,
      }).catch(() => null);
    }
    switchToStore(branch);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex flex-col justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="absolute inset-0 -z-10" onClick={onClose} />

      <div className="flex max-h-[85vh] w-full flex-col rounded-t-[24px] bg-surface text-text shadow-2xl animate-in slide-in-from-bottom duration-300 ease-out">
        <div className="flex flex-col items-center px-5 pt-3 pb-2 shrink-0">
          <div className="h-1 w-12 rounded-full bg-divider/60 mb-4" />

          <div className="flex w-full items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold tracking-tight text-text">
                Switch Level & Store
              </h3>
              <p className="text-[11px] font-normal text-text-muted mt-0.5">
                Move between Business HQ and Store Counters
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-bg text-text-muted active:scale-90 transition shadow-xs"
            >
              <FiX className="text-base" />
            </button>
          </div>
        </div>

        <div className="mx-5 my-2.5 shrink-0">
          <UITabs
            tabs={[
              {
                id: "business",
                label: "Business HQ",
                icon: <FiBriefcase className="text-xs" />,
                disabled: !canBusiness,
              },
              {
                id: "store",
                label: "Store Counter",
                icon: <FiMapPin className="text-xs" />,
                disabled: isStoreDisabled,
              },
            ]}
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId)}
            variant="segmented"
            size="sm"
            fullWidth={true}
          />
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
          <AnimatePresence mode="wait">
            {activeTab === "business" && canBusiness && (
              <motion.div
                key="mobile-business-tab"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, transform: "translateY(6px)" }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, transform: "translateY(0px)" }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, transform: "translateY(-6px)" }
                }
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isStoreLevel && currentBranch) {
                      saveSidebarRememberedBranch(
                        currentBranch,
                        activeCompanyId || currentBranch?.companyId,
                      );
                    }
                    switchToBusiness({ targetRoute: ROUTES.BUSINESS_DASHBOARD });
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-primary/10 border border-primary/30 p-3.5 text-left"
                >
                  <div>
                    <div className="text-[13px] font-bold text-primary">
                      Open Business HQ Dashboard
                    </div>
                    <div className="text-[10px] text-text-muted">
                      Companies, Accounting, Purchases & Team
                    </div>
                  </div>
                  <FiChevronRight className="text-primary" />
                </button>

                {/* Distinct Top Workspace Option */}
                <button
                  type="button"
                  onClick={() => handleSelectCompany(null)}
                  className={`flex w-full items-center justify-between rounded-xl p-3 text-left border ${
                    !currentCompany && !isStoreLevel
                      ? "bg-amber-500/15 border-amber-500/40"
                      : "bg-amber-500/[0.06] border-amber-500/20"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      <FiLayers className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-text truncate">
                          {currentWorkspace?.name || "Workspace"}
                        </span>
                        <span className="rounded px-1.5 py-0.5 bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold uppercase tracking-wider">
                          Workspace
                        </span>
                      </div>
                      <div className="text-[10px] text-text-muted">
                        All companies combined
                      </div>
                    </div>
                  </div>
                  {!currentCompany && !isStoreLevel && (
                    <FiCheck className="text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                </button>

                {companyList.length > 0 && (
                  <>
                    <div className="flex justify-between items-center pt-1.5 pl-1">
                      <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                        Companies
                      </span>
                    </div>

                    {companyList.map((comp) => {
                      const isActive = comp?._id === currentCompany?._id;
                      return (
                        <button
                          key={comp?._id}
                          type="button"
                          onClick={() => handleSelectCompany(comp)}
                          className={`flex w-full items-center justify-between rounded-xl p-3 text-left ${
                            isActive
                              ? "bg-primary-soft/40 border border-primary/30"
                              : "bg-bg/60 border border-transparent"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold truncate">
                              {comp?.name}
                            </div>
                            {comp?.gstin && (
                              <div className="text-[10px] font-mono text-text-muted">
                                GST: {comp.gstin}
                              </div>
                            )}
                          </div>
                          {isActive ? (
                            <FiCheck className="text-primary" />
                          ) : (
                            <FiChevronRight className="text-text-muted/60" />
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
              </motion.div>
            )}

            {activeTab === "store" && canStore && (
              <motion.div
                key="mobile-store-tab"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, transform: "translateY(6px)" }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, transform: "translateY(0px)" }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, transform: "translateY(-6px)" }
                }
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-2.5"
              >
                <div className="mb-1 pl-1">
                  <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                    Select Branch
                  </span>
                </div>

                {availableStores.length > 0 ? (
                  availableStores.map((br) => {
                    const isActive = br?._id === currentBranch?._id && isStoreLevel;
                    return (
                      <button
                        key={br?._id}
                        type="button"
                        onClick={() => handleSelectStore(br)}
                        className={`flex w-full items-center justify-between rounded-xl p-3.5 text-left transition-all ${
                          isActive
                            ? "bg-emerald-500/10 border border-emerald-500/30"
                            : "bg-bg/60 border border-transparent hover:bg-bg"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isActive
                                ? "bg-emerald-600 text-white"
                                : "bg-surface text-text-muted border border-divider/60"
                            }`}
                          >
                            <FiMapPin />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold truncate">
                              {br?.name}
                            </div>
                            <div className="text-[10px] text-text-muted">
                              {br?.city || br?.code || "Retail Store Counter"}
                            </div>
                          </div>
                        </div>
                        {isActive ? (
                          <FiCheck className="text-emerald-600" />
                        ) : (
                          <FiChevronRight className="text-text-muted/60" />
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="text-center py-8 bg-bg/40 rounded-xl border border-dashed border-divider p-4">
                    <FiMapPin className="text-text-muted/40 text-2xl mx-auto mb-2" />
                    <p className="text-[13px] font-bold text-text">
                      No Store Counters Found
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

const AppMobileContextSheet = ({ open, onClose }) => {
  useEscapeOverlay({
    id: "mobile-context-sheet",
    isOpen: Boolean(open),
    onClose,
  });

  if (!open) return null;
  return <AppMobileContextSheetContent onClose={onClose} />;
};

export default AppMobileContextSheet;
