// src/hooks/useBranchFilter.js

import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useBranch from "@/features/branch/hooks/useBranch";
import useCompany from "@/features/company/hooks/useCompany";

/**
 * Hook to manage multi-branch filtering at Business level,
 * automatically yielding undefined query filter when at Store level or when "all" is selected.
 */
export const useBranchFilter = (defaultBranchId = "all") => {
  const { currentLevel } = useNavigationPipeline();
  const { currentCompany, companies = [] } = useCompany();
  const { branches = [], fetchCompanyBranches } = useBranch();
  const [selectedBranchId, setSelectedBranchId] = useState(defaultBranchId);

  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const effectiveCompanyId =
    currentCompany?._id || (companies?.length === 1 ? companies[0]?._id : null);

  // Automatically fetch branches for active company at Business level if not yet loaded
  useEffect(() => {
    if (isBusinessLevel && effectiveCompanyId && (!branches || branches.length === 0)) {
      fetchCompanyBranches(effectiveCompanyId).catch(() => {});
    }
  }, [isBusinessLevel, effectiveCompanyId, branches, fetchCompanyBranches]);

  const branchOptions = useMemo(() => {
    const list = [
      { label: "All Branches", value: "all", branchCode: "ALL" },
      ...(branches || []).map((b) => ({
        label: b.name || "Unnamed Branch",
        value: b._id,
        branchCode: b.branchCode || "",
        address: b.address?.city || "",
      })),
    ];
    return list;
  }, [branches]);

  const selectedBranch = useMemo(() => {
    if (!selectedBranchId || selectedBranchId === "all") return null;
    return (branches || []).find((b) => String(b._id) === String(selectedBranchId)) || null;
  }, [branches, selectedBranchId]);

  // Query branch ID: only pass to API if at Business level AND a specific branch is selected
  const queryBranchId = useMemo(() => {
    if (!isBusinessLevel) return undefined;
    if (!selectedBranchId || selectedBranchId === "all") return undefined;
    return selectedBranchId;
  }, [isBusinessLevel, selectedBranchId]);

  const handleBranchChange = useCallback((newBranchId) => {
    setSelectedBranchId(newBranchId || "all");
  }, []);

  return {
    isBusinessLevel,
    currentLevel,
    selectedBranchId,
    setSelectedBranchId: handleBranchChange,
    queryBranchId,
    branchOptions,
    branches,
    selectedBranch,
  };
};

export default useBranchFilter;
