// src/hooks/useBranchFilter.js

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useCompany from "@/features/company/hooks/useCompany";
import { API_STATUS } from "@/constants";

const getBranchCompanyId = (branch) => {
  const raw = branch?.companyId?._id || branch?.companyId || "";
  return raw ? String(raw) : "";
};

/**
 * Hook to manage multi-branch filtering at Business level,
 * automatically yielding undefined query filter when at Store level or when "all" is selected.
 */
export const useBranchFilter = (defaultBranchId = "all") => {
  const { currentLevel } = useNavigationPipeline();
  const { currentCompany, companies = [] } = useCompany();
  const {
    branches = [],
    workspaceBranches = [],
    getCompanyBranches,
    getWorkspaceBranches,
    getCompanyBranchesStatus,
    getWorkspaceBranchesStatus,
  } = useBranch();
  const [selectedBranchId, setSelectedBranchId] = useState(defaultBranchId);
  const lastFetchedScopeRef = useRef(null);
  const prevCompanyIdRef = useRef(undefined);

  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const effectiveCompanyId =
    currentCompany?._id || (companies?.length === 1 ? companies[0]?._id : null);

  // Filter branches strictly to the active company so stale branches from an old company never leak
  const scopedBranches = useMemo(() => {
    if (effectiveCompanyId) {
      const targetId = String(effectiveCompanyId);
      const seen = new Set();
      const filtered = [];
      for (const b of [...(branches || []), ...(workspaceBranches || [])]) {
        const bid = String(b?._id || b?.id || "");
        if (!bid || seen.has(bid)) continue;
        const bc = getBranchCompanyId(b);
        if (!bc || bc === targetId) {
          seen.add(bid);
          filtered.push(b);
        }
      }
      return filtered;
    }
    return workspaceBranches?.length > 0 ? workspaceBranches : branches || [];
  }, [effectiveCompanyId, branches, workspaceBranches]);

  // Reset selected branch filter when switching between companies
  useEffect(() => {
    const normalizedId = effectiveCompanyId ? String(effectiveCompanyId) : null;
    if (prevCompanyIdRef.current !== undefined && prevCompanyIdRef.current !== normalizedId) {
      setSelectedBranchId("all");
    }
    prevCompanyIdRef.current = normalizedId;
  }, [effectiveCompanyId]);

  // Automatically fetch branches per scope at Business level when active company/workspace changes
  useEffect(() => {
    if (!isBusinessLevel) return;
    const scopeKey = effectiveCompanyId ? String(effectiveCompanyId) : "__workspace__";
    const hasScopedBranches = effectiveCompanyId
      ? scopedBranches.length > 0
      : (workspaceBranches?.length || 0) > 0;
    if (hasScopedBranches) return;
    if (lastFetchedScopeRef.current === scopeKey) return;
    if (
      getCompanyBranchesStatus === API_STATUS.LOADING ||
      getWorkspaceBranchesStatus === API_STATUS.LOADING
    ) {
      return;
    }

    lastFetchedScopeRef.current = scopeKey;
    if (effectiveCompanyId) {
      getCompanyBranches?.(effectiveCompanyId)?.catch(() => {});
    } else {
      getWorkspaceBranches?.()?.catch(() => {});
    }
  }, [
    isBusinessLevel,
    effectiveCompanyId,
    scopedBranches.length,
    workspaceBranches?.length,
    getCompanyBranches,
    getWorkspaceBranches,
    getCompanyBranchesStatus,
    getWorkspaceBranchesStatus,
  ]);

  const branchOptions = useMemo(() => {
    const list = [
      { label: "All Branches", value: "all", branchCode: "ALL" },
      ...scopedBranches.map((b) => ({
        label: b.name || "Unnamed Branch",
        value: b._id,
        branchCode: b.branchCode || "",
        address: b.address?.city || "",
      })),
    ];
    return list;
  }, [scopedBranches]);

  // Guard synchronously against stale branch selection before company switch effect runs
  const safeSelectedBranchId = useMemo(() => {
    if (!selectedBranchId || selectedBranchId === "all") return "all";
    if (scopedBranches.length === 0) return selectedBranchId;
    return scopedBranches.some((b) => String(b._id) === String(selectedBranchId))
      ? selectedBranchId
      : "all";
  }, [selectedBranchId, scopedBranches]);

  const selectedBranch = useMemo(() => {
    if (!safeSelectedBranchId || safeSelectedBranchId === "all") return null;
    return scopedBranches.find((b) => String(b._id) === String(safeSelectedBranchId)) || null;
  }, [scopedBranches, safeSelectedBranchId]);

  // Query branch ID: only pass to API if at Business level AND a specific branch is selected
  const queryBranchId = useMemo(() => {
    if (!isBusinessLevel) return undefined;
    if (!safeSelectedBranchId || safeSelectedBranchId === "all") return undefined;
    return safeSelectedBranchId;
  }, [isBusinessLevel, safeSelectedBranchId]);

  const handleBranchChange = useCallback((newBranchId) => {
    setSelectedBranchId(newBranchId || "all");
  }, []);

  return {
    isBusinessLevel,
    currentLevel,
    selectedBranchId: safeSelectedBranchId,
    setSelectedBranchId: handleBranchChange,
    queryBranchId,
    branchOptions,
    branches: scopedBranches,
    selectedBranch,
  };
};

export default useBranchFilter;
