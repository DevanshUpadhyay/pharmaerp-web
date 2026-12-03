const STATUS_IDLE = "idle";
const STATUS_LOADING = "loading";
const STATUS_SUCCESS = "success";
const STATUS_ERROR = "error";

export const DEFAULT_TYPES_SUMMARY = {
  totalTypes: 5,
  totalGroups: 0,
  totalAccounts: 0,
  totalDebit: 0,
  totalCredit: 0,
  netBalance: 0,
  netBalanceType: "dr",
};

export const DEFAULT_GROUPS_SUMMARY = {
  totalGroups: 0,
  rootGroups: 0,
  subgroups: 0,
  totalAccounts: 0,
  totalDebit: 0,
  totalCredit: 0,
  netBalance: 0,
  netBalanceType: "dr",
};

export const DEFAULT_ACCOUNTS_SUMMARY = {
  totalAccounts: 0,
  activeAccounts: 0,
  totalDebit: 0,
  totalCredit: 0,
  drCount: 0,
  crCount: 0,
  netBalance: 0,
  netBalanceType: "dr",
};

export const DEFAULT_LEDGER_SUMMARY = {
  total: 0,
  totalDebit: 0,
  totalCredit: 0,
};

const getItemId = (item) => {
  if (!item || typeof item !== "object") return "";
  return String(item._id ?? item.id ?? "");
};

export const dedupeAppendById = (existing = [], incoming = []) => {
  const result = [...existing];
  const seen = new Set(existing.map(getItemId).filter(Boolean));

  for (const item of incoming) {
    const id = getItemId(item);
    if (!id || !seen.has(id)) {
      if (id) seen.add(id);
      result.push(item);
    }
  }

  return result;
};

const isStaleRequest = (activeRequestId, incomingRequestId) =>
  Boolean(incomingRequestId && activeRequestId && activeRequestId !== incomingRequestId);

const resolveAppendFlag = (metaArgs = {}) =>
  Boolean(metaArgs?.append) || Number(metaArgs?.page || 1) > 1;

export const createInitialPyramidSliceState = () => ({
  // Tier 1: Account Natures / Types
  pyramidTypes: [],
  pyramidTypesSummary: { ...DEFAULT_TYPES_SUMMARY },
  getPyramidTypesStatus: STATUS_IDLE,
  _typesRequestId: null,

  // Tier 2: Account Groups by Nature
  pyramidGroups: [],
  pyramidGroupsNature: null,
  pyramidGroupsTotal: 0,
  pyramidGroupsPage: 1,
  pyramidGroupsLimit: 10,
  pyramidGroupsHasMore: false,
  pyramidGroupsIsLoadingMore: false,
  pyramidGroupsSummary: { ...DEFAULT_GROUPS_SUMMARY },
  getPyramidGroupsStatus: STATUS_IDLE,
  _groupsRequestId: null,

  // Tier 3: Group Accounts with Account Balances
  pyramidGroupAccounts: [],
  pyramidSelectedGroup: null,
  pyramidChildGroups: [],
  pyramidIncludeSubgroups: false,
  pyramidAccountsGroupId: null,
  pyramidAccountsTotal: 0,
  pyramidAccountsPage: 1,
  pyramidAccountsLimit: 10,
  pyramidAccountsHasMore: false,
  pyramidAccountsIsLoadingMore: false,
  pyramidAccountsSummary: { ...DEFAULT_ACCOUNTS_SUMMARY },
  getPyramidGroupAccountsStatus: STATUS_IDLE,
  _accountsRequestId: null,

  // Tier 4: Account Ledger Entries
  ledgerEntries: [],
  ledgerAccountId: null,
  ledgerTotal: 0,
  ledgerPage: 1,
  ledgerLimit: 10,
  ledgerHasMore: false,
  ledgerIsLoadingMore: false,
  ledgerSummary: { ...DEFAULT_LEDGER_SUMMARY },
  getLedgerStatus: STATUS_IDLE,
  _ledgerRequestId: null,

  // Flat General-Purpose Directory: All Ledger Accounts
  allAccounts: [],
  allAccountsTotal: 0,
  allAccountsPage: 1,
  allAccountsLimit: 10,
  allAccountsHasMore: false,
  allAccountsIsLoadingMore: false,
  allAccountsSummary: { ...DEFAULT_ACCOUNTS_SUMMARY },
  getAllAccountsStatus: STATUS_IDLE,
  _allAccountsRequestId: null,

  // Common operation & feedback state
  status: STATUS_IDLE,
  error: null,
  message: null,
  recalculateLedgerStatus: STATUS_IDLE,
});

// ---------------- Tier 1: Types ----------------
export const applyPyramidTypesPending = (state, requestId) => {
  state._typesRequestId = requestId || null;
  state.getPyramidTypesStatus = STATUS_LOADING;
  state.status = STATUS_LOADING;
  state.error = null;
};

export const applyPyramidTypesFulfilled = (state, payload = {}, requestId) => {
  if (isStaleRequest(state._typesRequestId, requestId)) return;
  state.getPyramidTypesStatus = STATUS_SUCCESS;
  state.status = STATUS_SUCCESS;
  state.pyramidTypes = Array.isArray(payload?.types) ? payload.types : [];
  state.pyramidTypesSummary = {
    ...DEFAULT_TYPES_SUMMARY,
    ...(payload?.summary || {}),
  };
};

export const applyPyramidTypesRejected = (state, errorMessage, requestId) => {
  if (isStaleRequest(state._typesRequestId, requestId)) return;
  state.getPyramidTypesStatus = STATUS_ERROR;
  state.status = STATUS_ERROR;
  state.error = errorMessage || "Failed to fetch account types";
};

// ---------------- Tier 2: Groups ----------------
export const applyPyramidGroupsPending = (state, metaArgs = {}, requestId) => {
  state._groupsRequestId = requestId || null;
  state.error = null;

  const isAppend = resolveAppendFlag(metaArgs);
  const nextNature = metaArgs?.nature ? String(metaArgs.nature).toUpperCase() : null;
  const natureChanged = Boolean(
    nextNature && state.pyramidGroupsNature && state.pyramidGroupsNature !== nextNature,
  );

  if (nextNature) {
    state.pyramidGroupsNature = nextNature;
  }

  if (isAppend && !natureChanged) {
    state.pyramidGroupsIsLoadingMore = true;
    return;
  }

  state.getPyramidGroupsStatus = STATUS_LOADING;
  state.status = STATUS_LOADING;
  state.pyramidGroupsIsLoadingMore = false;
  if (natureChanged) {
    state.pyramidGroups = [];
    state.pyramidGroupsTotal = 0;
    state.pyramidGroupsPage = 1;
    state.pyramidGroupsHasMore = false;
    state.pyramidGroupsSummary = { ...DEFAULT_GROUPS_SUMMARY };
  }
};

export const applyPyramidGroupsFulfilled = (
  state,
  payload = {},
  metaArgs = {},
  requestId,
) => {
  const resolvedRequestId =
    typeof metaArgs === "string" && !requestId ? metaArgs : requestId;
  const resolvedMeta = typeof metaArgs === "object" && metaArgs !== null ? metaArgs : {};
  if (isStaleRequest(state._groupsRequestId, resolvedRequestId)) return;

  const isAppend = resolveAppendFlag(resolvedMeta);
  const incoming = Array.isArray(payload?.groups) ? payload.groups : [];
  const total = Number(payload?.total ?? incoming.length) || 0;
  const page = Number(payload?.page ?? resolvedMeta?.page ?? 1) || 1;
  const limit = Number(payload?.limit ?? resolvedMeta?.limit ?? 10) || 10;

  state.getPyramidGroupsStatus = STATUS_SUCCESS;
  state.status = STATUS_SUCCESS;
  state.pyramidGroupsIsLoadingMore = false;

  if (payload?.nature) {
    state.pyramidGroupsNature = String(payload.nature).toUpperCase();
  }

  state.pyramidGroups = isAppend
    ? dedupeAppendById(state.pyramidGroups, incoming)
    : incoming;
  state.pyramidGroupsTotal = total;
  state.pyramidGroupsPage = page;
  state.pyramidGroupsLimit = limit;
  state.pyramidGroupsHasMore =
    state.pyramidGroups.length < total && incoming.length > 0;
  state.pyramidGroupsSummary = {
    ...DEFAULT_GROUPS_SUMMARY,
    ...(payload?.summary || {}),
  };
};

export const applyPyramidGroupsRejected = (
  state,
  errorMessage,
  metaArgs = {},
  requestId,
) => {
  const resolvedRequestId =
    typeof metaArgs === "string" && !requestId ? metaArgs : requestId;
  const resolvedMeta = typeof metaArgs === "object" && metaArgs !== null ? metaArgs : {};
  if (isStaleRequest(state._groupsRequestId, resolvedRequestId)) return;

  const isAppend = resolveAppendFlag(resolvedMeta);
  state.pyramidGroupsIsLoadingMore = false;
  if (!isAppend) {
    state.getPyramidGroupsStatus = STATUS_ERROR;
  }
  state.status = STATUS_ERROR;
  state.error = errorMessage || "Failed to fetch account groups";
};

export const resetPyramidGroupsState = (state) => {
  state.pyramidGroups = [];
  state.pyramidGroupsNature = null;
  state.pyramidGroupsTotal = 0;
  state.pyramidGroupsPage = 1;
  state.pyramidGroupsHasMore = false;
  state.pyramidGroupsIsLoadingMore = false;
  state.pyramidGroupsSummary = { ...DEFAULT_GROUPS_SUMMARY };
  state.getPyramidGroupsStatus = STATUS_IDLE;
  state._groupsRequestId = null;
};

// ---------------- Tier 3: Group Accounts ----------------
export const applyPyramidGroupAccountsPending = (state, metaArgs = {}, requestId) => {
  state._accountsRequestId = requestId || null;
  state.error = null;

  const isAppend = resolveAppendFlag(metaArgs);
  const nextGroupId = metaArgs?.accountGroupId ? String(metaArgs.accountGroupId) : null;
  const groupChanged =
    Boolean(nextGroupId && state.pyramidAccountsGroupId && state.pyramidAccountsGroupId !== nextGroupId);

  if (nextGroupId) {
    state.pyramidAccountsGroupId = nextGroupId;
  }

  if (isAppend && !groupChanged) {
    state.pyramidAccountsIsLoadingMore = true;
    return;
  }

  state.getPyramidGroupAccountsStatus = STATUS_LOADING;
  state.status = STATUS_LOADING;
  state.pyramidAccountsIsLoadingMore = false;
  if (groupChanged) {
    state.pyramidGroupAccounts = [];
    state.pyramidSelectedGroup = null;
    state.pyramidChildGroups = [];
    state.pyramidAccountsTotal = 0;
    state.pyramidAccountsPage = 1;
    state.pyramidAccountsHasMore = false;
    state.pyramidAccountsSummary = { ...DEFAULT_ACCOUNTS_SUMMARY };
  }
};

export const applyPyramidGroupAccountsFulfilled = (
  state,
  payload = {},
  metaArgs = {},
  requestId,
) => {
  if (isStaleRequest(state._accountsRequestId, requestId)) return;

  const isAppend = resolveAppendFlag(metaArgs);
  const incoming = Array.isArray(payload?.accounts) ? payload.accounts : [];
  const total = Number(payload?.total ?? incoming.length) || 0;
  const page = Number(payload?.page ?? metaArgs?.page ?? 1) || 1;
  const limit = Number(payload?.limit ?? metaArgs?.limit ?? 10) || 10;

  state.getPyramidGroupAccountsStatus = STATUS_SUCCESS;
  state.status = STATUS_SUCCESS;
  state.pyramidAccountsIsLoadingMore = false;
  state.pyramidSelectedGroup = payload?.group ?? state.pyramidSelectedGroup;
  state.pyramidChildGroups = Array.isArray(payload?.childGroups) ? payload.childGroups : [];
  state.pyramidIncludeSubgroups = Boolean(payload?.includeSubgroups);

  state.pyramidGroupAccounts = isAppend
    ? dedupeAppendById(state.pyramidGroupAccounts, incoming)
    : incoming;

  state.pyramidAccountsTotal = total;
  state.pyramidAccountsPage = page;
  state.pyramidAccountsLimit = limit;
  state.pyramidAccountsHasMore =
    state.pyramidGroupAccounts.length < total && incoming.length > 0;
  state.pyramidAccountsSummary = {
    ...DEFAULT_ACCOUNTS_SUMMARY,
    ...(payload?.summary || {}),
  };
};

export const applyPyramidGroupAccountsRejected = (
  state,
  errorMessage,
  metaArgs = {},
  requestId,
) => {
  if (isStaleRequest(state._accountsRequestId, requestId)) return;
  const isAppend = resolveAppendFlag(metaArgs);
  state.pyramidAccountsIsLoadingMore = false;
  if (!isAppend) {
    state.getPyramidGroupAccountsStatus = STATUS_ERROR;
  }
  state.status = STATUS_ERROR;
  state.error = errorMessage || "Failed to fetch group accounts";
};

export const resetPyramidGroupAccountsState = (state) => {
  state.pyramidGroupAccounts = [];
  state.pyramidSelectedGroup = null;
  state.pyramidChildGroups = [];
  state.pyramidIncludeSubgroups = false;
  state.pyramidAccountsGroupId = null;
  state.pyramidAccountsTotal = 0;
  state.pyramidAccountsPage = 1;
  state.pyramidAccountsHasMore = false;
  state.pyramidAccountsIsLoadingMore = false;
  state.pyramidAccountsSummary = { ...DEFAULT_ACCOUNTS_SUMMARY };
  state.getPyramidGroupAccountsStatus = STATUS_IDLE;
  state._accountsRequestId = null;
};

// ---------------- Tier 4: Account Ledger Entries ----------------
export const applyLedgerPending = (state, metaArgs = {}, requestId) => {
  state._ledgerRequestId = requestId || null;
  state.error = null;
  state.message = null;

  const isAppend = resolveAppendFlag(metaArgs);
  const nextAccountId = metaArgs?.accountId ? String(metaArgs.accountId) : null;
  const accountChanged =
    Boolean(nextAccountId && state.ledgerAccountId && state.ledgerAccountId !== nextAccountId);

  if (nextAccountId) {
    state.ledgerAccountId = nextAccountId;
  }

  if (isAppend && !accountChanged) {
    state.ledgerIsLoadingMore = true;
    return;
  }

  state.getLedgerStatus = STATUS_LOADING;
  state.status = STATUS_LOADING;
  state.ledgerIsLoadingMore = false;
  if (accountChanged) {
    state.ledgerEntries = [];
    state.ledgerTotal = 0;
    state.ledgerPage = 1;
    state.ledgerHasMore = false;
    state.ledgerSummary = { ...DEFAULT_LEDGER_SUMMARY };
  }
};

export const applyLedgerFulfilled = (state, payload = {}, metaArgs = {}, requestId) => {
  if (isStaleRequest(state._ledgerRequestId, requestId)) return;

  const isAppend = resolveAppendFlag(metaArgs);
  const incoming = Array.isArray(payload?.entries) ? payload.entries : [];
  const total = Number(payload?.total ?? incoming.length) || 0;
  const page = Number(payload?.page ?? metaArgs?.page ?? 1) || 1;
  const limit = Number(payload?.limit ?? metaArgs?.limit ?? 10) || 10;

  state.status = STATUS_SUCCESS;
  state.getLedgerStatus = STATUS_SUCCESS;
  state.ledgerIsLoadingMore = false;

  state.ledgerEntries = isAppend ? dedupeAppendById(state.ledgerEntries, incoming) : incoming;
  state.ledgerTotal = total;
  state.ledgerPage = page;
  state.ledgerLimit = limit;
  state.ledgerHasMore = state.ledgerEntries.length < total && incoming.length > 0;
  state.ledgerSummary = {
    total,
    totalDebit: Number(payload?.meta?.totalDebit ?? 0) || 0,
    totalCredit: Number(payload?.meta?.totalCredit ?? 0) || 0,
  };
};

export const applyLedgerRejected = (state, errorMessage, metaArgs = {}, requestId) => {
  if (isStaleRequest(state._ledgerRequestId, requestId)) return;
  const isAppend = resolveAppendFlag(metaArgs);
  state.ledgerIsLoadingMore = false;
  if (!isAppend) {
    state.getLedgerStatus = STATUS_ERROR;
  }
  state.status = STATUS_ERROR;
  state.error = errorMessage || "Something went wrong";
};

export const resetLedgerEntriesState = (state) => {
  state.ledgerEntries = [];
  state.ledgerAccountId = null;
  state.ledgerTotal = 0;
  state.ledgerPage = 1;
  state.ledgerHasMore = false;
  state.ledgerIsLoadingMore = false;
  state.ledgerSummary = { ...DEFAULT_LEDGER_SUMMARY };
  state.getLedgerStatus = STATUS_IDLE;
  state._ledgerRequestId = null;
};

// ---------------- All Accounts Directory ----------------
export const applyAllAccountsPending = (state, metaArgs = {}, requestId) => {
  state._allAccountsRequestId = requestId || null;
  state.error = null;

  const isAppend = resolveAppendFlag(metaArgs);
  if (isAppend) {
    state.allAccountsIsLoadingMore = true;
    return;
  }

  state.getAllAccountsStatus = STATUS_LOADING;
  state.status = STATUS_LOADING;
  state.allAccountsIsLoadingMore = false;
};

export const applyAllAccountsFulfilled = (
  state,
  payload = {},
  metaArgs = {},
  requestId,
) => {
  if (isStaleRequest(state._allAccountsRequestId, requestId)) return;

  const isAppend = resolveAppendFlag(metaArgs);
  const incoming = Array.isArray(payload?.accounts) ? payload.accounts : [];
  const total = Number(payload?.total ?? incoming.length) || 0;
  const page = Number(payload?.page ?? metaArgs?.page ?? 1) || 1;
  const limit = Number(payload?.limit ?? metaArgs?.limit ?? 10) || 10;

  state.getAllAccountsStatus = STATUS_SUCCESS;
  state.status = STATUS_SUCCESS;
  state.allAccountsIsLoadingMore = false;
  state.allAccounts = isAppend
    ? dedupeAppendById(state.allAccounts, incoming)
    : incoming;
  state.allAccountsTotal = total;
  state.allAccountsPage = page;
  state.allAccountsLimit = limit;
  state.allAccountsHasMore =
    state.allAccounts.length < total && incoming.length > 0;
  state.allAccountsSummary = {
    ...DEFAULT_ACCOUNTS_SUMMARY,
    ...(payload?.summary || {}),
  };
};

export const applyAllAccountsRejected = (
  state,
  errorMessage,
  metaArgs = {},
  requestId,
) => {
  if (isStaleRequest(state._allAccountsRequestId, requestId)) return;
  const isAppend = resolveAppendFlag(metaArgs);
  state.allAccountsIsLoadingMore = false;
  if (!isAppend) {
    state.getAllAccountsStatus = STATUS_ERROR;
  }
  state.status = STATUS_ERROR;
  state.error = errorMessage || "Failed to fetch ledger accounts";
};

export const resetAllAccountsState = (state) => {
  state.allAccounts = [];
  state.allAccountsTotal = 0;
  state.allAccountsPage = 1;
  state.allAccountsHasMore = false;
  state.allAccountsIsLoadingMore = false;
  state.allAccountsSummary = { ...DEFAULT_ACCOUNTS_SUMMARY };
  state.getAllAccountsStatus = STATUS_IDLE;
  state._allAccountsRequestId = null;
};
