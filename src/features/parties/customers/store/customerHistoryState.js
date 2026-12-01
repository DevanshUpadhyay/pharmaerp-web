import { API_STATUS } from "../../../../constants/statuses.js";

export const DEFAULT_HISTORY_PAGE_LIMIT = 15;

export const createInitialHistoryState = (limit = DEFAULT_HISTORY_PAGE_LIMIT) => ({
  customerId: null,
  activeRequestId: null,
  items: [],
  familyMembers: [],
  page: 1,
  limit,
  total: 0,
  totalAmount: 0,
  hasMore: false,
  status: API_STATUS.IDLE,
  isLoadingMore: false,
  error: null,
});

export const applyHistoryPending = (bucket, arg = {}, requestId = null) => {
  const nextCustomerId = arg?.customerId ? String(arg.customerId) : null;
  const isSameCustomer =
    nextCustomerId && bucket.customerId && String(bucket.customerId) === nextCustomerId;
  const isAppend = Boolean(arg?.append && isSameCustomer);

  bucket.customerId = nextCustomerId;
  bucket.activeRequestId = requestId || null;
  bucket.error = null;

  if (isAppend) {
    bucket.isLoadingMore = true;
  } else {
    bucket.items = [];
    bucket.page = 1;
    bucket.total = 0;
    bucket.totalAmount = 0;
    bucket.hasMore = false;
    bucket.status = API_STATUS.LOADING;
    bucket.isLoadingMore = false;
    if (!isSameCustomer) {
      bucket.familyMembers = [];
    }
  }
};

export const applyHistoryFulfilled = (bucket, payload = {}, requestId = null) => {
  if (requestId && bucket.activeRequestId && bucket.activeRequestId !== requestId) {
    return;
  }
  if (
    payload?.customerId &&
    bucket.customerId &&
    String(payload.customerId) !== String(bucket.customerId)
  ) {
    return;
  }

  const incomingItems = Array.isArray(payload.items) ? payload.items : [];
  const total = Number(payload.total ?? incomingItems.length);
  const page = Number(payload.page ?? 1);
  const limit = Number(payload.limit ?? bucket.limit ?? DEFAULT_HISTORY_PAGE_LIMIT);
  const isAppend = Boolean(payload.append && page > 1);

  if (isAppend) {
    const seenIds = new Set(bucket.items.map((item) => String(item._id || item.id)));
    const freshItems = incomingItems.filter((item) => {
      const key = String(item._id || item.id);
      if (seenIds.has(key)) return false;
      seenIds.add(key);
      return true;
    });
    bucket.items = [...bucket.items, ...freshItems];
  } else {
    bucket.items = incomingItems;
  }

  if (Array.isArray(payload.familyMembers)) {
    bucket.familyMembers = payload.familyMembers;
  }

  bucket.page = page;
  bucket.limit = limit;
  bucket.total = total;
  bucket.totalAmount = Number(payload.totalAmount ?? 0);
  bucket.hasMore = bucket.items.length < total && incomingItems.length > 0;
  bucket.status = API_STATUS.SUCCESS;
  bucket.isLoadingMore = false;
  bucket.error = null;
};

export const applyHistoryRejected = (bucket, errorMessage, arg = {}, requestId = null) => {
  if (requestId && bucket.activeRequestId && bucket.activeRequestId !== requestId) {
    return;
  }
  bucket.isLoadingMore = false;
  if (!arg?.append) {
    bucket.status = API_STATUS.ERROR;
  }
  bucket.error = errorMessage || "Failed to load customer history";
};
