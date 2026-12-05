// src/layouts/app/mobile/AppMobileContextSheet.jsx
// Option B Two-Level Mobile Context Switcher: Business HQ <-> Store Counter

import { useEffect, useState } from "react";
import {
  FiX,
  FiBriefcase,
  FiMapPin,
  FiCheck,
  FiChevronRight,
  FiPlus,
} from "react-icons/fi";
import { Link } from "react-router-dom";
import { ROUTES } from "@/constants";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import { UITabs } from "@/components/ui";
import useUser from "@/features/user/hooks/useUser";
import { usePermission } from "@/hooks";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";

const AppMobileContextSheet = ({ open, onClose }) => {
  const { updateActiveContext } = useUser();
  const { isOwner, can, canWorkLevel } = usePermission();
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
    !canBusiness || isStoreLevel ? "store" : "business",
  );
  const [storeFilterCompanyId, setStoreFilterCompanyId] = useState("all");

  useEscapeOverlay({
    id: "mobile-context-sheet",
    isOpen: Boolean(open),
    onClose,
  });

  useEffect(() => {
    if (!open) return;
    setActiveTab(!canBusiness || isStoreLevel ? "store" : "business");
    setStoreFilterCompanyId(
      currentCompany?._id || currentCompany?.id || (companies.length === 1 ? companies[0]?._id : "all") || "all",
    );
    getWorkspaceCompanies?.().catch(() => null);
    getWorkspaceBranches?.().catch(() => null);
    if (currentCompany?._id) {
      getCompanyBranches?.(currentCompany._id).catch(() => null);
    }
  }, [
    open,
    canBusiness,
    isStoreLevel,
    currentCompany?._id,
    currentCompany?.id,
    companies,
    getWorkspaceCompanies,
    getCompanyBranches,
    getWorkspaceBranches,
  ]);

  if (!open) return null;

  const sortedCompanies = [...(companies || [])].sort((a, b) =>
    String(a?.name || "").localeCompare(String(b?.name || "")),
  );
  const rawStoresPool =
    workspaceBranches.length >= branches.length ? workspaceBranches : branches;
  const availableStores = (
    !storeFilterCompanyId || storeFilterCompanyId === "all"
      ? rawStoresPool
      : rawStoresPool.filter(
          (b) =>
            String(b?.companyId?._id || b?.companyId || "") ===
            String(storeFilterCompanyId),
        )
  )
    .slice()
    .sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || "")));

  const handleSelectCompany = async (compOrNull) => {
    if (!canBusiness) return;
    selectCompany(compOrNull);
    if (currentWorkspace?._id) {
      await updateActiveContext({
        workspaceId: currentWorkspace._id,
        companyId: compOrNull?._id || compOrNull?.id || null,
        branchId: null,
      }).catch(() => null);
    }
    if (isStoreLevel) {
      switchToBusiness({ company: compOrNull });
    }
    onClose();
  };

  const handleSelectStore = async (branch) => {
    if (!canStore) return;
    if (currentWorkspace?._id) {
      await updateActiveContext({
        workspaceId: currentWorkspace._id,
        companyId:
          branch.companyId?._id ||
          branch.companyId ||
          currentCompany?._id ||
          null,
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
                disabled: !canStore,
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
          {activeTab === "business" && canBusiness && (
            <div className="space-y-2.5 animate-in fade-in duration-200">
              <button
                type="button"
                onClick={() => {
                  switchToBusiness();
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

              {companies.length > 1 && (
                <>
                  <div className="flex justify-between items-center pt-2 pl-1">
                    <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                      Company Scope
                    </span>
                    {(isOwner || can("company:create")) && (
                      <Link
                        to={ROUTES.CREATE_COMPANY}
                        onClick={onClose}
                        className="text-[11px] font-bold text-primary flex items-center gap-1"
                      >
                        <FiPlus /> New Company
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectCompany(null)}
                    className={`flex w-full items-center justify-between rounded-xl p-3 text-left ${
                      !currentCompany
                        ? "bg-primary-soft/40 border border-primary/30"
                        : "bg-bg/60 border border-transparent"
                    }`}
                  >
                    <span className="text-xs font-bold">
                      All Companies ({companies.length})
                    </span>
                    {!currentCompany && <FiCheck className="text-primary" />}
                  </button>

                  {sortedCompanies.map((comp) => {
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
            </div>
          )}

          {activeTab === "store" && canStore && (
            <div className="space-y-2.5 animate-in fade-in duration-200">
              {sortedCompanies.length > 1 && (
                <div className="space-y-1.5 pb-1">
                  <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider pl-1 block">
                    1. Select Company
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStoreFilterCompanyId("all");
                        getWorkspaceBranches?.().catch(() => null);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                        storeFilterCompanyId === "all"
                          ? "bg-primary text-primary-contrast border-primary"
                          : "bg-bg/70 text-text border-border"
                      }`}
                    >
                      All Companies
                    </button>
                    {sortedCompanies.map((c) => {
                      const cid = c._id || c.id;
                      const active = String(storeFilterCompanyId) === String(cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => {
                            setStoreFilterCompanyId(cid);
                            getCompanyBranches?.(cid).catch(() => null);
                          }}
                          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                            active
                              ? "bg-primary text-primary-contrast border-primary"
                              : "bg-bg/70 text-text border-border"
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center mb-1 pl-1">
                <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                  {sortedCompanies.length > 1 ? "2. Select Store Location" : "Select Store Location"}
                </span>
                {canBusiness && (isOwner || can("branch:create")) && (
                  <Link
                    to={ROUTES.CREATE_BRANCH}
                    onClick={onClose}
                    className="text-[11px] font-bold text-primary flex items-center gap-1"
                  >
                    <FiPlus /> New Store
                  </Link>
                )}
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppMobileContextSheet;
