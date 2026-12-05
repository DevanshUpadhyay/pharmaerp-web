// src/layouts/app/components/sidebar/SidebarLevelIndicator.jsx
// Option B Hierarchical Sidebar Switcher:
// - Business HQ: All Companies (parent) -> Sorted Companies (child)
// - Store Counter: 1. Select Company -> 2. Select Store (filtered by company)

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Building2,
  Store,
  ChevronLeft,
  ChevronDown,
  Check,
  X,
  ArrowUpDown,
  Layers,
  Search,
  Plus,
} from "lucide-react";
import { ROUTES } from "@/constants";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import usePermission from "@/hooks/usePermission";
import useWorkspace from "@/features/workspace/hooks/useWorkspace";
import useCompany from "@/features/company/hooks/useCompany";
import useBranch from "@/features/branch/hooks/useBranch";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";

const getEntityId = (entity) => {
  if (!entity) return "";
  if (typeof entity === "object") return String(entity._id || entity.id || "");
  return String(entity);
};

export const SidebarLevelIndicator = ({
  collapsed = false,
  onToggleCollapse,
  onExpand,
  onOpenChange,
  showClose = false,
  onClose,
}) => {
  const {
    isBusinessLevel,
    isStoreLevel,
    canAscendToBusiness,
    canEnterStore,
    switchToBusiness,
    switchToStore,
    selectCompany,
  } = useNavigationPipeline();

  const { can } = usePermission();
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

  // openPanel: null | "business" | "store"
  const [openPanel, setOpenPanel] = useState(null);
  const [companySortOrder, setCompanySortOrder] = useState("asc"); // "asc" (A-Z) | "desc" (Z-A)
  const [searchTerm, setSearchTerm] = useState("");
  const [storeFilterCompanyId, setStoreFilterCompanyId] = useState("all");
  const containerRef = useRef(null);

  const isDropdownOpen = openPanel !== null;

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

  const hydrateCompaniesAndBranches = (targetCompanyId) => {
    if (!companies || companies.length === 0) {
      getWorkspaceCompanies?.().catch(() => null);
    }
    getWorkspaceBranches?.().catch(() => null);
    if (targetCompanyId && targetCompanyId !== "all") {
      getCompanyBranches?.(targetCompanyId).catch(() => null);
    }
  };

  const openModePanel = (mode) => {
    if (collapsed && onExpand) {
      onExpand();
      return;
    }
    if (openPanel === mode) {
      setOpenPanel(null);
      return;
    }

    const activeCompanyId = getEntityId(currentCompany);
    const defaultCompanyId =
      activeCompanyId || (companies.length === 1 ? getEntityId(companies[0]) : "all");

    setStoreFilterCompanyId(defaultCompanyId);
    setSearchTerm("");
    hydrateCompaniesAndBranches(defaultCompanyId);
    setOpenPanel(mode);
  };

  const toggleCompanySort = (e) => {
    e?.stopPropagation();
    setCompanySortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
  };

  // Deduplicated pool of all known stores (workspaceBranches preferred, fallback to branches)
  const allStoresPool = useMemo(() => {
    const map = new Map();
    for (const b of workspaceBranches || []) {
      const id = getEntityId(b);
      if (id) map.set(id, b);
    }
    for (const b of branches || []) {
      const id = getEntityId(b);
      if (id && !map.has(id)) map.set(id, b);
    }
    return Array.from(map.values());
  }, [workspaceBranches, branches]);

  // Map companyId -> store count
  const storeCountByCompany = useMemo(() => {
    const counts = {};
    for (const b of allStoresPool) {
      const cid = getEntityId(b?.companyId);
      if (cid) counts[cid] = (counts[cid] || 0) + 1;
    }
    return counts;
  }, [allStoresPool]);

  // Lookup company by ID for Store labels
  const companyMap = useMemo(() => {
    const map = new Map();
    for (const c of companies || []) {
      const id = getEntityId(c);
      if (id) map.set(id, c);
    }
    return map;
  }, [companies]);

  // Sorted & searched companies list
  const sortedCompanies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = (companies || []).filter((c) => {
      if (!q) return true;
      return (
        String(c.name || "").toLowerCase().includes(q) ||
        String(c.legalName || "").toLowerCase().includes(q) ||
        String(c.code || "").toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      const nameA = String(a?.name || a?.legalName || "").toLowerCase();
      const nameB = String(b?.name || b?.legalName || "").toLowerCase();
      return companySortOrder === "asc"
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });
  }, [companies, searchTerm, companySortOrder]);

  // Filtered & sorted stores for Step 2 inside Store panel
  const filteredStoresForCompany = useMemo(() => {
    const isAll = !storeFilterCompanyId || storeFilterCompanyId === "all";
    const list = isAll
      ? allStoresPool
      : allStoresPool.filter(
          (b) => getEntityId(b?.companyId) === String(storeFilterCompanyId),
        );

    return [...list].sort((a, b) => {
      const nameA = String(a?.name || "").toLowerCase();
      const nameB = String(b?.name || "").toLowerCase();
      return companySortOrder === "asc"
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });
  }, [allStoresPool, storeFilterCompanyId, companySortOrder]);

  const activeCompanyId = getEntityId(currentCompany);
  const activeBranchId = getEntityId(currentBranch);
  const hasMultipleCompanies = companies.length > 1;

  const titleText = isStoreLevel
    ? currentBranch?.name || "Store Counter"
    : currentCompany?.name ||
      (hasMultipleCompanies ? "All Companies" : currentWorkspace?.name || "Business HQ");

  const subText = isStoreLevel
    ? currentCompany?.name || "Store Counter"
    : hasMultipleCompanies && !currentCompany
      ? `${currentWorkspace?.name || "Business"} • ${companies.length} Companies`
      : hasMultipleCompanies
        ? `${currentWorkspace?.name || "Business"} • Company`
        : currentWorkspace?.name || "Business HQ";

  const handleSelectBusinessParent = () => {
    setOpenPanel(null);
    if (isStoreLevel) {
      switchToBusiness({ company: null });
    } else if (activeCompanyId) {
      selectCompany(null);
    }
    getWorkspaceBranches?.().catch(() => null);
    onClose?.();
  };

  const handleSelectBusinessCompany = (company) => {
    const cid = getEntityId(company);
    setOpenPanel(null);
    if (isStoreLevel) {
      switchToBusiness({ company });
    } else if (activeCompanyId !== cid) {
      selectCompany(company);
    }
    getCompanyBranches?.(cid).catch(() => null);
    onClose?.();
  };

  const handleSelectStep1Company = (cidOrAll) => {
    setStoreFilterCompanyId(cidOrAll);
    if (cidOrAll === "all") {
      getWorkspaceBranches?.().catch(() => null);
    } else {
      getCompanyBranches?.(cidOrAll).catch(() => null);
    }
  };

  const handleSelectStep2Store = (branch) => {
    const branchCompId = getEntityId(branch?.companyId);
    const resolvedCompany =
      (branchCompId && companyMap.get(branchCompId)) ||
      (storeFilterCompanyId !== "all" && companyMap.get(storeFilterCompanyId)) ||
      currentCompany ||
      companies[0] ||
      null;

    setOpenPanel(null);
    switchToStore(branch, { company: resolvedCompany });
    onClose?.();
  };

  if (collapsed) {
    return (
      <div className="flex h-13 shrink-0 items-center justify-center border-b border-border px-2">
        <button
          type="button"
          onClick={() => openModePanel(isStoreLevel ? "store" : "business")}
          title={`${titleText} (${isStoreLevel ? "Store" : "Business"}) — Click to expand`}
          className={`flex size-8.5 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            isStoreLevel
              ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-primary/10 border-primary/25 text-primary"
          }`}
        >
          {isStoreLevel ? (
            <Store className="size-4" />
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
      className="relative flex flex-col border-b border-border bg-surface/60 px-2.5 py-2 shrink-0"
    >
      {/* Top Row: Active Level Identity + Collapse / Close Button */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => openModePanel(isStoreLevel ? "store" : "business")}
          className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg px-1.5 py-1 hover:bg-surface-hover transition-colors text-left cursor-pointer"
        >
          <div
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${
              isStoreLevel
                ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                : "bg-primary/10 border-primary/25 text-primary"
            }`}
          >
            {isStoreLevel ? (
              <Store className="size-4" />
            ) : (
              <Building2 className="size-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="text-[13px] font-bold text-text truncate">
                {titleText}
              </span>
              <ChevronDown
                className={`size-3 text-text-muted shrink-0 transition-transform ${
                  isDropdownOpen ? "rotate-180" : ""
                }`}
              />
            </div>
            <div className="text-[10px] font-medium text-text-muted truncate">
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

      {/* Fast Business <-> Store Segmented Toggle */}
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-surface-alt p-0.5 border border-border/60">
        <button
          type="button"
          disabled={!canAscendToBusiness}
          onClick={() => {
            if (!canAscendToBusiness) return;
            if (isStoreLevel) {
              setOpenPanel(null);
              switchToBusiness();
              onClose?.();
            } else {
              openModePanel("business");
            }
          }}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition-all ${
            isBusinessLevel || openPanel === "business"
              ? "bg-primary text-primary-contrast shadow-2xs cursor-pointer"
              : canAscendToBusiness
                ? "text-text-muted hover:text-text cursor-pointer"
                : "text-text-muted/40 cursor-not-allowed"
          }`}
        >
          <Building2 className="size-3" />
          <span>Business</span>
        </button>

        <button
          type="button"
          disabled={!canEnterStore}
          onClick={() => {
            if (!canEnterStore) return;
            openModePanel("store");
          }}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition-all ${
            isStoreLevel || openPanel === "store"
              ? "bg-emerald-600 text-white shadow-2xs cursor-pointer"
              : canEnterStore
                ? "text-text-muted hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                : "text-text-muted/40 cursor-not-allowed"
          }`}
        >
          <Store className="size-3" />
          <span>Store</span>
        </button>
      </div>

      {/* Hierarchical Context Switcher Panel */}
      {isDropdownOpen && (
        <div className="mt-2 rounded-xl border border-border bg-surface p-2 shadow-lg space-y-2 max-h-[calc(100dvh-145px)] overflow-y-auto">
          {/* Search Bar (only when >4 companies) */}
          {companies.length > 4 && (
            <div className="relative">
              <Search className="size-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter company..."
                className="w-full rounded-lg border border-border bg-bg pl-7 pr-2 py-1 text-[11px] text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {/* MODE A: Business HQ -> All Companies (Parent) + Sorted Companies */}
          {openPanel === "business" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Business Scope
                </span>
                {hasMultipleCompanies && (
                  <button
                    type="button"
                    onClick={toggleCompanySort}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-text-muted hover:bg-surface-hover hover:text-text cursor-pointer"
                    title="Sort companies alphabetically"
                  >
                    <ArrowUpDown className="size-2.5" />
                    <span>{companySortOrder === "asc" ? "A-Z" : "Z-A"}</span>
                  </button>
                )}
              </div>

              {/* Parent Option: All Companies */}
              {hasMultipleCompanies && (
                <button
                  type="button"
                  onClick={handleSelectBusinessParent}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    isBusinessLevel && !activeCompanyId
                      ? "bg-primary/12 text-primary font-semibold border border-primary/25"
                      : "hover:bg-surface-hover text-text border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="size-3.5 text-primary shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate leading-tight">All Companies</div>
                      <div className="text-[10px] text-text-muted font-normal">
                        Parent • {companies.length} companies
                      </div>
                    </div>
                  </div>
                  {isBusinessLevel && !activeCompanyId && (
                    <Check className="size-3.5 shrink-0" />
                  )}
                </button>
              )}

              {/* Child Companies Tree */}
              <div
                className={
                  hasMultipleCompanies
                    ? "ml-2 pl-2 border-l border-border/70 space-y-0.5 max-h-48 overflow-y-auto"
                    : "space-y-0.5"
                }
              >
                {sortedCompanies.length === 0 ? (
                  <p className="px-2 py-2 text-[11px] text-text-muted">
                    No matching companies.
                  </p>
                ) : (
                  sortedCompanies.map((c) => {
                    const cid = getEntityId(c);
                    const isSelected = isBusinessLevel && activeCompanyId === cid;
                    const count = storeCountByCompany[cid];
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => handleSelectBusinessCompany(c)}
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/12 text-primary font-semibold"
                            : "hover:bg-surface-hover text-text"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Building2 className="size-3.5 shrink-0 opacity-80" />
                          <div className="min-w-0">
                            <div className="truncate leading-tight">{c.name}</div>
                            {(c.code || count !== undefined) && (
                              <div className="text-[10px] text-text-muted font-normal truncate">
                                {[
                                  c.code,
                                  count !== undefined
                                    ? `${count} ${count === 1 ? "store" : "stores"}`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </div>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check className="size-3.5 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* MODE B: Two-Step Store Launcher (1. Select Company -> 2. Select Store) */}
          {openPanel === "store" && (
            <div className="space-y-2">
              {/* Step 1: Company Selector */}
              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    1. Select Company
                  </span>
                  {hasMultipleCompanies && (
                    <button
                      type="button"
                      onClick={toggleCompanySort}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-text-muted hover:bg-surface-hover hover:text-text cursor-pointer"
                      title="Sort alphabetically"
                    >
                      <ArrowUpDown className="size-2.5" />
                      <span>{companySortOrder === "asc" ? "A-Z" : "Z-A"}</span>
                    </button>
                  )}
                </div>

                {hasMultipleCompanies ? (
                  <div className="space-y-0.5 max-h-32 overflow-y-auto rounded-lg border border-border/60 bg-surface-alt/40 p-1">
                    <button
                      type="button"
                      onClick={() => handleSelectStep1Company("all")}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition-colors cursor-pointer ${
                        storeFilterCompanyId === "all"
                          ? "bg-primary/12 text-primary font-semibold"
                          : "hover:bg-surface-hover text-text"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Layers className="size-3 shrink-0" />
                        <span>All Companies ({allStoresPool.length})</span>
                      </span>
                      {storeFilterCompanyId === "all" && (
                        <Check className="size-3 shrink-0" />
                      )}
                    </button>

                    {sortedCompanies.map((c) => {
                      const cid = getEntityId(c);
                      const isSel = storeFilterCompanyId === cid;
                      const count = storeCountByCompany[cid];
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => handleSelectStep1Company(cid)}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] transition-colors cursor-pointer ${
                            isSel
                              ? "bg-primary/12 text-primary font-semibold"
                              : "hover:bg-surface-hover text-text"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Building2 className="size-3 shrink-0 opacity-80" />
                            <span className="truncate">{c.name}</span>
                            {count !== undefined && (
                              <span className="text-[9.5px] opacity-70 font-mono">
                                ({count})
                              </span>
                            )}
                          </span>
                          {isSel && <Check className="size-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-surface-alt/40 px-2 py-1.5 text-[11px] font-semibold text-text">
                    <Building2 className="size-3.5 text-primary shrink-0" />
                    <span className="truncate">
                      {companies[0]?.name || currentCompany?.name || "Primary Company"}
                    </span>
                  </div>
                )}
              </div>

              {/* Step 2: Stores Filtered by Selected Company */}
              <div className="space-y-1 border-t border-border/60 pt-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    2. Select Store
                  </span>
                  {canAscendToBusiness && can("branch:create") && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetComp =
                          storeFilterCompanyId !== "all"
                            ? companyMap.get(storeFilterCompanyId)
                            : undefined;
                        setOpenPanel(null);
                        switchToBusiness({
                          company: targetComp,
                          targetRoute: ROUTES.CREATE_BRANCH,
                        });
                        onClose?.();
                      }}
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Plus className="size-2.5" />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {filteredStoresForCompany.length === 0 ? (
                  <p className="px-2 py-2 text-[11px] text-text-muted">
                    {storeFilterCompanyId !== "all"
                      ? `No stores under ${companyMap.get(storeFilterCompanyId)?.name || "this company"}.`
                      : "No store branches created yet."}
                  </p>
                ) : (
                  <div className="space-y-0.5 max-h-44 overflow-y-auto">
                    {filteredStoresForCompany.map((b) => {
                      const bid = getEntityId(b);
                      const branchCompId = getEntityId(b?.companyId);
                      const compName =
                        b?.companyId?.name || companyMap.get(branchCompId)?.name;
                      const isSelected = isStoreLevel && activeBranchId === bid;

                      return (
                        <button
                          key={bid}
                          type="button"
                          onClick={() => handleSelectStep2Store(b)}
                          className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold"
                              : "hover:bg-surface-hover text-text"
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <Store className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="truncate leading-tight">{b.name}</div>
                              {storeFilterCompanyId === "all" && compName && (
                                <div className="text-[10px] text-text-muted font-normal truncate">
                                  {compName}
                                </div>
                              )}
                            </div>
                          </div>
                          {isSelected && <Check className="size-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SidebarLevelIndicator;
