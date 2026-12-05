// src/hooks/useCompanyFilter.js

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigationPipeline, PIPELINE_LEVELS } from "@/contexts/NavigationPipelineContext";
import useCompany from "@/features/company/hooks/useCompany";
import { API_STATUS } from "@/constants";

/**
 * Hook to manage multi-company filtering at Business level.
 * Yields undefined query filter when at Store level, when companies.length <= 1, or when "all" is selected.
 */
export const useCompanyFilter = (defaultCompanyId = "all") => {
  const { currentLevel } = useNavigationPipeline();
  const {
    companies = [],
    currentCompany,
    getWorkspaceCompanies,
    fetchWorkspaceCompanies,
    getWorkspaceCompaniesStatus,
  } = useCompany();
  const [selectedCompanyId, setSelectedCompanyId] = useState(defaultCompanyId);
  const hasRequestedRef = useRef(false);

  const isBusinessLevel =
    currentLevel === PIPELINE_LEVELS.BUSINESS || currentLevel === "business";

  const loadCompanies = fetchWorkspaceCompanies || getWorkspaceCompanies;

  // Automatically fetch companies for the business workspace if not yet loaded
  useEffect(() => {
    if (
      isBusinessLevel &&
      (!companies || companies.length === 0) &&
      !hasRequestedRef.current &&
      getWorkspaceCompaniesStatus !== API_STATUS.LOADING &&
      typeof loadCompanies === "function"
    ) {
      hasRequestedRef.current = true;
      loadCompanies().catch(() => {});
    }
  }, [isBusinessLevel, companies, getWorkspaceCompaniesStatus, loadCompanies]);

  const companyOptions = useMemo(() => {
    const list = [
      { label: "All Companies", value: "all", companyCode: "ALL" },
      ...(companies || []).map((c) => ({
        label: c.name || c.legalName || "Unnamed Company",
        value: c._id,
        companyCode: c.code || "",
        status: c.status || "active",
      })),
    ];
    return list;
  }, [companies]);

  const selectedCompany = useMemo(() => {
    if (!selectedCompanyId || selectedCompanyId === "all") return null;
    return (
      (companies || []).find((c) => String(c._id) === String(selectedCompanyId)) ||
      null
    );
  }, [companies, selectedCompanyId]);

  const canFilterCompanies = isBusinessLevel && (companies?.length || 0) > 1;

  // Query company ID: only pass to API if multi-company Business level AND a specific company is selected
  const queryCompanyId = useMemo(() => {
    if (!canFilterCompanies) return undefined;
    if (!selectedCompanyId || selectedCompanyId === "all") return undefined;
    return selectedCompanyId;
  }, [canFilterCompanies, selectedCompanyId]);

  const activeCompanyId = useMemo(
    () =>
      queryCompanyId ||
      currentCompany?._id ||
      (companies?.length === 1 ? companies[0]?._id : null) ||
      undefined,
    [queryCompanyId, currentCompany?._id, companies],
  );

  // True at Store level, for single-company pharmacies, or when a specific company is active
  const hasCompanyContext = !isBusinessLevel || Boolean(activeCompanyId);

  // Show multi-company row badges only when viewing "All Companies" across >1 companies
  const showCompanyBadges =
    canFilterCompanies && !queryCompanyId && !currentCompany?._id;

  const handleCompanyChange = useCallback((newCompanyId) => {
    setSelectedCompanyId(newCompanyId || "all");
  }, []);

  return {
    isBusinessLevel,
    canFilterCompanies,
    hasCompanyContext,
    showCompanyBadges,
    activeCompanyId,
    currentCompany,
    currentLevel,
    selectedCompanyId,
    setSelectedCompanyId: handleCompanyChange,
    queryCompanyId,
    companyOptions,
    companies,
    selectedCompany,
  };
};

export default useCompanyFilter;
