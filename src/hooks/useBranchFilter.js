// src/hooks/useBranchFilter.js

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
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
  const { branches = [], getCompanyBranches } = useBranch();
  const [selectedBranchId, setSelectedBranchId] = useState(defaultBranchId);
  const fetchedCompanyIdRef = useRef(null);

  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";
  const effectiveCompanyId =
    currentCompany?._id || (companies?.length === 1 ? companies[0]?._id : null);

  // Strictly keep branches connected to the active company (guard against workspace-wide Redux list)
  const companyBranches = useMemo(() => {
    if (!effectiveCompanyId) return branches || [];
    return (branches || []).filter((b) => {
      const bCompanyId =
        typeof b?.companyId === "object" ? b.companyId?._id : b?.companyId;
      return !bCompanyId || String(bCompanyId) === String(effectiveCompanyId);
    });
  }, [branches, effectiveCompanyId]);

  // Re-fetch branches whenever the active company changes or companyBranches is empty
  useEffect(() => {
    if (!isBusinessLevel || !effectiveCompanyId || typeof getCompanyBranches !== "function") return;
    if (
      fetchedCompanyIdRef.current === String(effectiveCompanyId) &&
      companyBranches.length > 0
    ) {
      return;
    }
    if (fetchedCompanyIdRef.current === String(effectiveCompanyId)) return;
    fetchedCompanyIdRef.current = String(effectiveCompanyId);
    getCompanyBranches(effectiveCompanyId).catch(() => {});
  }, [isBusinessLevel, effectiveCompanyId, companyBranches.length, getCompanyBranches]);

  const branchOptions = useMemo(() => {
    const list = [
      { label: "All Branches", value: "all", branchCode: "ALL" },
      ...companyBranches.map((b) => ({
        label: b.name || "Unnamed Branch",
        value: b._id,
        branchCode: b.branchCode || "",
        address: b.address?.city || "",
      })),
    ];
    return list;
  }, [companyBranches]);

  const selectedBranch = useMemo(() => {
    if (!selectedBranchId || selectedBranchId === "all") return null;
    return companyBranches.find((b) => String(b._id) === String(selectedBranchId)) || null;
  }, [companyBranches, selectedBranchId]);

  // Reset selectedBranchId back to "all" if switching companies left a foreign branch selected
  const safeSelectedBranchId = useMemo(() => {
    if (!selectedBranchId || selectedBranchId === "all") return "all";
    if (companyBranches.length === 0) return selectedBranchId;
    return companyBranches.some((b) => String(b._id) === String(selectedBranchId))
      ? selectedBranchId
      : "all";
  }, [selectedBranchId, companyBranches]);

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
    branches: companyBranches,
    selectedBranch,
  };
};

export default useBranchFilter;
