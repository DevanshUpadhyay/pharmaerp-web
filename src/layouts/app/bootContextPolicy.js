// src/layouts/app/bootContextPolicy.js
// Pure deterministic boot & refresh context policy (Option B: business | store, zero Work Modes)

import {
  PIPELINE_LEVELS,
  normalizePipelineLevel,
  getLevelFromPathname,
} from "../../contexts/routePipelinePolicy.js";
import { clampWorkLevelToAllowed } from "../../utils/workAccess.js";

/**
 * Normalizes a persisted ID string from localStorage.
 * Discards empty/nullish sentinel strings ("null", "undefined", "").
 */
export const normalizeStoredId = (value) => {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") {
    return null;
  }
  return trimmed;
};

/**
 * Finds an entity by _id or id in a list.
 */
export const findEntityById = (items, targetId) => {
  const cleanId = normalizeStoredId(targetId);
  if (!cleanId || !Array.isArray(items) || items.length === 0) return null;
  return (
    items.find((item) => String(item?._id || item?.id || "") === cleanId) || null
  );
};

export const normalizeArrayPayload = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.companies)) return payload.companies;
  if (Array.isArray(payload?.branches)) return payload.branches;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

/**
 * Resolves the requested boot level synchronously from saved storage or current URL.
 * Maps legacy workspace/company -> business and branch -> store, then clamps to role's allowed levels.
 */
export const resolveRequestedBootLevel = ({
  savedLevel,
  pathname = "/",
  allowedWorkLevels = null,
} = {}) => {
  const cleanSaved = normalizePipelineLevel(savedLevel);
  const candidate =
    cleanSaved ||
    getLevelFromPathname(pathname) ||
    PIPELINE_LEVELS.BUSINESS;

  if (Array.isArray(allowedWorkLevels) && allowedWorkLevels.length > 0) {
    return clampWorkLevelToAllowed(candidate, allowedWorkLevels);
  }
  return candidate;
};

/**
 * Returns true if async company/branch hydration must run on boot or level sync.
 * Ensures single-company Business auto-selects companies[0] cleanly.
 */
export const needsContextHydration = ({
  requestedLevel,
  savedCompanyId,
  savedBranchId,
  currentCompany,
  currentBranch,
  companies = null,
} = {}) => {
  const cleanLevel =
    normalizePipelineLevel(requestedLevel) || PIPELINE_LEVELS.BUSINESS;
  const targetCompanyId = normalizeStoredId(savedCompanyId);
  const targetBranchId = normalizeStoredId(savedBranchId);
  const activeCompanyId = currentCompany?._id || currentCompany?.id || null;
  const activeBranchId = currentBranch?._id || currentBranch?.id || null;

  if (cleanLevel === PIPELINE_LEVELS.STORE) {
    if (!activeCompanyId || !activeBranchId) return true;
    if (targetCompanyId && String(activeCompanyId) !== targetCompanyId) {
      return true;
    }
    if (targetBranchId && String(activeBranchId) !== targetBranchId) {
      return true;
    }
    return false;
  }

  // Business level: branch context should stay unset
  if (activeBranchId) return true;

  // Single-company auto-selection check
  if (Array.isArray(companies) && companies.length === 1 && !activeCompanyId) {
    return true;
  }

  // If companies list isn't loaded yet at boot (companies == null), hydrate on first boot
  if (companies === null && !activeCompanyId) {
    return true;
  }

  // If a specific saved company exists, ensure Redux has it loaded
  if (targetCompanyId && targetCompanyId !== "all") {
    if (!activeCompanyId || String(activeCompanyId) !== targetCompanyId) {
      return true;
    }
  }

  return false;
};

/**
 * Async boot context hydrator.
 * - On `business` level:
 *   - If companies.length === 1 -> auto-selects companies[0]!
 *   - If companies.length > 1 and savedCompanyId matches a company -> restores savedCompanyId.
 *   - If companies.length > 1 and savedCompanyId is missing / "all" / deleted -> company stays null ("All Companies").
 *   - Branch is always cleared (`null`).
 * - On `store` level:
 *   - Restores company & branch (validating branch exists under company, or fetching saved branch by ID).
 *   - If savedBranchId was deleted on server and user has Business access -> falls back cleanly to Business level (`company` retained, `branch: null`).
 *   - If user only has Store access and no saved branch matches -> falls back to `branches[0]` when available.
 */
export const hydrateBootContext = async ({
  savedLevel,
  savedCompanyId,
  savedBranchId,
  savedWorkspaceId,
  pathname = "/",
  workspaces = [],
  currentWorkspace = null,
  allowedWorkLevels = null,
  fetchWorkspaces,
  fetchCompanies,
  fetchBranches,
  fetchBranchById,
} = {}) => {
  const cleanSavedCompanyId = normalizeStoredId(savedCompanyId);
  const cleanSavedBranchId = normalizeStoredId(savedBranchId);
  const cleanSavedWorkspaceId = normalizeStoredId(savedWorkspaceId);

  const requestedLevel = resolveRequestedBootLevel({
    savedLevel,
    pathname,
    allowedWorkLevels,
  });

  // ── 1. Workspace resolution ─────────────────────────────────────────────────
  let wsList = Array.isArray(workspaces) ? workspaces : [];
  if (wsList.length === 0 && typeof fetchWorkspaces === "function") {
    wsList = normalizeArrayPayload(await fetchWorkspaces().catch(() => []));
  }

  let resolvedWorkspace = currentWorkspace || null;
  if (!resolvedWorkspace && wsList.length > 0) {
    if (cleanSavedWorkspaceId) {
      resolvedWorkspace =
        wsList.find((w) => {
          const item = w?.workspace || w;
          return String(item?._id || item?.id || "") === cleanSavedWorkspaceId;
        })?.workspace ||
        wsList.find(
          (w) => String(w?._id || w?.id || "") === cleanSavedWorkspaceId,
        ) ||
        null;
    }
    if (!resolvedWorkspace) {
      resolvedWorkspace = wsList[0]?.workspace || wsList[0] || null;
    }
  }

  const workspaceId = resolvedWorkspace?._id || resolvedWorkspace?.id || null;
  if (!workspaceId) {
    return {
      workspace: null,
      company: null,
      branch: null,
      companies: [],
      branches: [],
      effectiveLevel: requestedLevel,
      storageUpdates: {
        activeLevel: requestedLevel,
        activeCompanyId: null,
        activeBranchId: null,
      },
    };
  }

  // ── 2. Companies resolution ─────────────────────────────────────────────────
  const companies =
    typeof fetchCompanies === "function"
      ? normalizeArrayPayload(await fetchCompanies().catch(() => []))
      : [];

  // ── 3. Business Level Hydration ─────────────────────────────────────────────
  if (requestedLevel === PIPELINE_LEVELS.BUSINESS) {
    let resolvedCompany = null;
    if (companies.length === 1) {
      resolvedCompany = companies[0];
    } else if (
      companies.length > 1 &&
      cleanSavedCompanyId &&
      cleanSavedCompanyId !== "all"
    ) {
      resolvedCompany = findEntityById(companies, cleanSavedCompanyId) || null;
    }

    const companyId = resolvedCompany?._id || resolvedCompany?.id || null;
    let branches = [];
    if (companyId && typeof fetchBranches === "function") {
      branches = normalizeArrayPayload(
        await fetchBranches(companyId).catch(() => []),
      );
    }

    return {
      workspace: resolvedWorkspace,
      company: resolvedCompany,
      branch: null,
      companies,
      branches,
      effectiveLevel: PIPELINE_LEVELS.BUSINESS,
      storageUpdates: {
        activeLevel: PIPELINE_LEVELS.BUSINESS,
        activeCompanyId: companyId,
        activeBranchId: null,
      },
    };
  }

  // ── 4. Store Level Hydration ────────────────────────────────────────────────
  let resolvedCompany = null;
  let resolvedBranch = null;
  let branches = [];

  if (cleanSavedCompanyId && cleanSavedCompanyId !== "all") {
    resolvedCompany = findEntityById(companies, cleanSavedCompanyId);
  }

  // If savedCompanyId didn't match or wasn't stored, try resolving via savedBranchId
  if (
    !resolvedCompany &&
    cleanSavedBranchId &&
    typeof fetchBranchById === "function"
  ) {
    const directBranch = await fetchBranchById(cleanSavedBranchId).catch(
      () => null,
    );
    const branchCompanyId =
      directBranch?.companyId?._id || directBranch?.companyId || null;
    if (branchCompanyId) {
      resolvedCompany = findEntityById(companies, branchCompanyId);
    }
  }

  // Fall back to first available company when hydrating Store level
  if (!resolvedCompany && companies.length > 0) {
    resolvedCompany = companies[0];
  }

  const companyId = resolvedCompany?._id || resolvedCompany?.id || null;
  if (companyId && typeof fetchBranches === "function") {
    branches = normalizeArrayPayload(
      await fetchBranches(companyId).catch(() => []),
    );
  }

  if (cleanSavedBranchId) {
    resolvedBranch = findEntityById(branches, cleanSavedBranchId);
  }

  const businessAllowed =
    !Array.isArray(allowedWorkLevels) ||
    allowedWorkLevels.length === 0 ||
    allowedWorkLevels.includes(PIPELINE_LEVELS.BUSINESS);

  // If savedBranchId was explicitly requested but deleted on server, stay at Business when allowed
  if (cleanSavedBranchId && !resolvedBranch) {
    if (businessAllowed) {
      return {
        workspace: resolvedWorkspace,
        company: resolvedCompany,
        branch: null,
        companies,
        branches,
        effectiveLevel: PIPELINE_LEVELS.BUSINESS,
        storageUpdates: {
          activeLevel: PIPELINE_LEVELS.BUSINESS,
          activeCompanyId: companyId,
          activeBranchId: null,
        },
      };
    }
    // Store-only staff: fall back to first available branch if any
    if (branches.length > 0) {
      resolvedBranch = branches[0];
    }
  } else if (!cleanSavedBranchId && branches.length > 0) {
    resolvedBranch = branches[0];
  }

  const branchId = resolvedBranch?._id || resolvedBranch?.id || null;
  const effectiveLevel =
    companyId && branchId
      ? PIPELINE_LEVELS.STORE
      : businessAllowed
        ? PIPELINE_LEVELS.BUSINESS
        : PIPELINE_LEVELS.STORE;

  return {
    workspace: resolvedWorkspace,
    company: resolvedCompany,
    branch: resolvedBranch,
    companies,
    branches,
    effectiveLevel,
    storageUpdates: {
      activeLevel: effectiveLevel,
      activeCompanyId: companyId,
      activeBranchId: effectiveLevel === PIPELINE_LEVELS.STORE ? branchId : null,
    },
  };
};

/**
 * Prevents premature deep-link evaluation during initial async boot & setup status load.
 */
export const shouldDeferDeepLinkEvaluation = ({
  isSyncComplete = false,
  isSetupLoading = false,
  workspaceId = null,
  setupStatus = null,
} = {}) => {
  if (!isSyncComplete) return true;
  if (isSetupLoading) return true;
  if (workspaceId && !setupStatus) return true;
  return false;
};
