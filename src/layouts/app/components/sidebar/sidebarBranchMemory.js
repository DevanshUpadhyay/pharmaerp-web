// src/layouts/app/components/sidebar/sidebarBranchMemory.js
// Dedicated localStorage memory ONLY for Sidebar Business <-> Store tab quick return.
// Intentionally isolated from PIPELINE_STORAGE_KEYS so core app routing/API headers remain untouched.

export const SIDEBAR_REMEMBERED_BRANCH_KEY = "pharmaerp:sidebar:last_branch";

export const extractSidebarEntityId = (entity) => {
  if (!entity) return "";
  if (typeof entity === "object") {
    return String(entity._id || entity.id || "");
  }
  return String(entity);
};

const getStorage = () => {
  if (typeof globalThis !== "undefined" && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
};

/**
 * Remember the active/selected store branch (scoped to its companyId) for sidebar tabs only.
 */
export const saveSidebarRememberedBranch = (
  branch,
  companyIdOverride = null,
) => {
  const storage = getStorage();
  const branchId = extractSidebarEntityId(branch);
  if (!storage || !branchId) return null;

  const companyId =
    extractSidebarEntityId(companyIdOverride) ||
    extractSidebarEntityId(branch?.companyId) ||
    null;

  const snapshot = {
    _id: branchId,
    id: branchId,
    name: branch?.name || "",
    branchCode: branch?.branchCode || branch?.code || "",
    code: branch?.code || branch?.branchCode || "",
    companyId,
  };

  try {
    storage.setItem(SIDEBAR_REMEMBERED_BRANCH_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota or privacy-mode errors
  }

  return snapshot;
};

/**
 * Read remembered branch ONLY when a non-empty activeCompanyId matches (or no mismatch).
 * Returns null at Workspace scope (empty activeCompanyId) or when belonging to another company.
 */
export const readSidebarRememberedBranch = (activeCompanyId = null) => {
  const storage = getStorage();
  if (!storage) return null;

  const normalizedCompanyId = extractSidebarEntityId(activeCompanyId);
  if (!normalizedCompanyId) return null;

  try {
    const raw = storage.getItem(SIDEBAR_REMEMBERED_BRANCH_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    const branchId = extractSidebarEntityId(parsed);
    if (!branchId) return null;

    const storedCompanyId = extractSidebarEntityId(parsed?.companyId);
    if (storedCompanyId && storedCompanyId !== normalizedCompanyId) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
};

/**
 * Clear sidebar remembered branch (required when moving back to Workspace level or logging out).
 */
export const clearSidebarRememberedBranch = () => {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(SIDEBAR_REMEMBERED_BRANCH_KEY);
  } catch {
    // ignore storage errors
  }
};
