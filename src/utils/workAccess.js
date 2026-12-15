// src/utils/workAccess.js
// Canonical Two-Level ("business" | "store"), No-Mode Work-Level Helper

export const WORK_LEVELS = Object.freeze({
  BUSINESS: "business",
  STORE: "store",
});

export const WORK_LEVEL_RANK = Object.freeze({
  [WORK_LEVELS.STORE]: 1,
  [WORK_LEVELS.BUSINESS]: 2,
});

export const WORK_ACCESS_PERMISSIONS = Object.freeze({
  BUSINESS_LEVEL: "work-level:business",
  STORE_LEVEL: "work-level:store",
});

export const LEGACY_WORK_ACCESS_PERMISSIONS = Object.freeze([
  "work-mode:view",
  "work-mode:operation",
  "work-level:workspace",
  "work-level:company",
  "work-level:branch",
]);

const LEGACY_LEVEL_ALIASES = Object.freeze({
  workspace: WORK_LEVELS.BUSINESS,
  company: WORK_LEVELS.BUSINESS,
  branch: WORK_LEVELS.STORE,
});

export const WORK_LEVEL_TO_PERMISSION = Object.freeze({
  [WORK_LEVELS.BUSINESS]: WORK_ACCESS_PERMISSIONS.BUSINESS_LEVEL,
  [WORK_LEVELS.STORE]: WORK_ACCESS_PERMISSIONS.STORE_LEVEL,
});

export const PERMISSION_TO_WORK_LEVEL = Object.freeze({
  [WORK_ACCESS_PERMISSIONS.BUSINESS_LEVEL]: WORK_LEVELS.BUSINESS,
  [WORK_ACCESS_PERMISSIONS.STORE_LEVEL]: WORK_LEVELS.STORE,
  "work-level:workspace": WORK_LEVELS.BUSINESS,
  "work-level:company": WORK_LEVELS.BUSINESS,
  "work-level:branch": WORK_LEVELS.STORE,
});

export const WORK_ACCESS_META = Object.freeze({
  [WORK_ACCESS_PERMISSIONS.BUSINESS_LEVEL]: Object.freeze({
    key: WORK_ACCESS_PERMISSIONS.BUSINESS_LEVEL,
    name: "Business (Head Office) Access",
    description:
      "Allows head-office & management dashboards, company/branch settings, staff/roles, accounting, purchases, and all Store views.",
  }),
  [WORK_ACCESS_PERMISSIONS.STORE_LEVEL]: Object.freeze({
    key: WORK_ACCESS_PERMISSIONS.STORE_LEVEL,
    name: "Store (Counter / Branch) Access",
    description:
      "Restricts member access to daily counter billing, POS, shifts, branch stock, and Store operations.",
  }),
});

export const isWorkAccessPermissionKey = (permission) =>
  typeof permission === "string" &&
  (permission.startsWith("work-mode:") || permission.startsWith("work-level:"));

export const parsePermissionKey = (permission = "") => {
  const clean = String(permission || "").trim();
  const [moduleKey = "", action = ""] = clean.split(":");
  return { module: moduleKey, action };
};

export const normalizeWorkLevel = (level) => {
  const raw = String(level || "")
    .trim()
    .toLowerCase();
  if (Object.values(WORK_LEVELS).includes(raw)) return raw;
  return LEGACY_LEVEL_ALIASES[raw] || null;
};

export const expandWorkLevelHierarchy = (highestLevel) => {
  const normalized = normalizeWorkLevel(highestLevel);
  if (normalized === WORK_LEVELS.BUSINESS) {
    return [WORK_LEVELS.BUSINESS, WORK_LEVELS.STORE];
  }
  return [WORK_LEVELS.STORE];
};

export const extractWorkLevelFromPermissions = (permissions = []) => {
  let highest = null;
  let highestRank = 0;

  for (const permission of Array.isArray(permissions) ? permissions : []) {
    const level = PERMISSION_TO_WORK_LEVEL[permission];
    if (!level) continue;
    const rank = WORK_LEVEL_RANK[level] || 0;
    if (rank > highestRank) {
      highestRank = rank;
      highest = level;
    }
  }
  return highest;
};

export const resolveRoleWorkAccess = (role = null, { isOwner = false } = {}) => {
  if (isOwner) {
    return {
      isOwner: true,
      highestWorkLevel: WORK_LEVELS.BUSINESS,
      defaultWorkLevel: WORK_LEVELS.BUSINESS,
      allowedWorkLevels: [WORK_LEVELS.BUSINESS, WORK_LEVELS.STORE],
    };
  }

  const permissions = Array.isArray(role?.permissions) ? role.permissions : [];
  const explicitLevel = normalizeWorkLevel(
    role?.workLevel || role?.workAccess?.highestWorkLevel,
  );
  const permLevel = extractWorkLevelFromPermissions(permissions);

  const highestWorkLevel =
    explicitLevel || permLevel || WORK_LEVELS.STORE;

  return {
    isOwner: false,
    highestWorkLevel,
    defaultWorkLevel: highestWorkLevel,
    allowedWorkLevels: expandWorkLevelHierarchy(highestWorkLevel),
  };
};

export const resolveMyWorkAccess = (myAccess = null, options = {}) => {
  if (!myAccess) {
    if (options.isOwner) {
      return resolveRoleWorkAccess(null, { isOwner: true });
    }
    return null;
  }

  const isOwner = Boolean(myAccess.isOwner || options.isOwner);
  if (isOwner) {
    return resolveRoleWorkAccess(myAccess.role, { isOwner: true });
  }

  const wa = myAccess.workAccess || {};
  const highestWorkLevel = normalizeWorkLevel(
    wa.highestWorkLevel || wa.defaultWorkLevel,
  );
  if (highestWorkLevel) {
    const allowedWorkLevels = Array.isArray(wa.allowedWorkLevels) && wa.allowedWorkLevels.length > 0
      ? Array.from(
          new Set(
            wa.allowedWorkLevels
              .map((lvl) => normalizeWorkLevel(lvl))
              .filter(Boolean),
          ),
        )
      : expandWorkLevelHierarchy(highestWorkLevel);

    return {
      isOwner: false,
      highestWorkLevel,
      defaultWorkLevel: normalizeWorkLevel(wa.defaultWorkLevel) || highestWorkLevel,
      allowedWorkLevels:
        allowedWorkLevels.length > 0
          ? allowedWorkLevels
          : expandWorkLevelHierarchy(highestWorkLevel),
    };
  }

  if (myAccess.role) {
    return resolveRoleWorkAccess(myAccess.role, { isOwner: false });
  }

  return resolveRoleWorkAccess(
    { permissions: myAccess.permissions || [] },
    { isOwner: false },
  );
};

export const isWorkLevelAllowed = (workAccess, targetLevel) => {
  if (!workAccess) return false;
  if (workAccess.isOwner) return true;
  const clean = normalizeWorkLevel(targetLevel);
  if (!clean) return false;
  return Boolean(workAccess.allowedWorkLevels?.includes(clean));
};

export const clampWorkLevelToAllowed = (requestedLevel, workAccessOrAllowed) => {
  const allowedLevels = Array.isArray(workAccessOrAllowed)
    ? workAccessOrAllowed
    : workAccessOrAllowed?.allowedWorkLevels;
  const cleanRequested = normalizeWorkLevel(requestedLevel);

  if (!Array.isArray(allowedLevels) || allowedLevels.length === 0) {
    return cleanRequested || WORK_LEVELS.BUSINESS;
  }

  const normalizedAllowed = Array.from(
    new Set(allowedLevels.map((lvl) => normalizeWorkLevel(lvl)).filter(Boolean)),
  );
  if (normalizedAllowed.length === 0) {
    return cleanRequested || WORK_LEVELS.BUSINESS;
  }

  if (cleanRequested && normalizedAllowed.includes(cleanRequested)) {
    return cleanRequested;
  }

  let best = WORK_LEVELS.STORE;
  let bestRank = 0;
  for (const lvl of normalizedAllowed) {
    const rank = WORK_LEVEL_RANK[lvl] || 0;
    if (rank > bestRank) {
      bestRank = rank;
      best = lvl;
    }
  }
  return best;
};

export const syncPermissionsWithWorkAccess = ({
  permissions = [],
  workLevel,
} = {}) => {
  const stripped = (Array.isArray(permissions) ? permissions : []).filter(
    (p) => !isWorkAccessPermissionKey(p),
  );

  const normalizedLevel = normalizeWorkLevel(workLevel) || WORK_LEVELS.STORE;
  const levelPerm = WORK_LEVEL_TO_PERMISSION[normalizedLevel];

  return {
    workLevel: normalizedLevel,
    permissions: Array.from(new Set([...stripped, levelPerm].filter(Boolean))),
  };
};

export default {
  WORK_LEVELS,
  WORK_LEVEL_RANK,
  WORK_ACCESS_PERMISSIONS,
  LEGACY_WORK_ACCESS_PERMISSIONS,
  WORK_LEVEL_TO_PERMISSION,
  PERMISSION_TO_WORK_LEVEL,
  WORK_ACCESS_META,
  isWorkAccessPermissionKey,
  parsePermissionKey,
  normalizeWorkLevel,
  expandWorkLevelHierarchy,
  extractWorkLevelFromPermissions,
  resolveRoleWorkAccess,
  resolveMyWorkAccess,
  isWorkLevelAllowed,
  clampWorkLevelToAllowed,
  syncPermissionsWithWorkAccess,
};
