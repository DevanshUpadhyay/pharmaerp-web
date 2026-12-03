// pharmaerp-web/src/utils/escapeOverlayStack.js

const AUTH_OR_BOOT_PATHS = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/accept-invitation",
  "/choose-work-mode",
  "/setup-center",
]);

const ROOT_HUB_PATHS = new Set([
  "/dashboard",
  "/workspace-operations",
  "/company-operations",
  "/branch-operations",
]);

const FALLBACK_OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[aria-modal="true"]',
  ".MuiDialog-root",
  ".MuiDrawer-root",
  ".MuiModal-root",
  '[role="listbox"]',
  '[role="menu"]',
  '[data-select-open="true"]',
].join(", ");

const normalizePath = (pathname = "/") => {
  const raw = String(pathname || "/").split("?")[0].split("#")[0];
  const trimmed = raw.replace(/\/+$/, "");
  return trimmed || "/";
};

export function isAuthOrBootPath(pathname) {
  const norm = normalizePath(pathname);
  return (
    AUTH_OR_BOOT_PATHS.has(norm) ||
    norm.startsWith("/onboarding")
  );
}

export function isRootOrAuthEscapeBlocked(pathname) {
  const norm = normalizePath(pathname);
  return isAuthOrBootPath(norm) || ROOT_HUB_PATHS.has(norm);
}

export function createEscapeStack() {
  const stack = [];

  const register = ({ id, onClose, enabled = true }) => {
    if (!id) return;
    const existingIndex = stack.findIndex((item) => item.id === id);
    if (existingIndex >= 0) {
      stack[existingIndex] = {
        ...stack[existingIndex],
        onClose,
        enabled,
      };
      return;
    }
    stack.push({ id, onClose, enabled });
  };

  const unregister = (id) => {
    if (!id) return;
    const idx = stack.findIndex((item) => item.id === id);
    if (idx >= 0) {
      stack.splice(idx, 1);
    }
  };

  const getTopRawEntry = () =>
    stack.length > 0 ? stack[stack.length - 1] : null;

  const getTopEntry = () => {
    const top = getTopRawEntry();
    if (!top) return null;
    if (top.enabled === false) return null;
    return top;
  };

  const handleEscape = () => {
    const top = getTopRawEntry();
    if (!top) {
      return { handled: false };
    }
    if (top.enabled === false) {
      // Blocked top overlay (e.g. confirm dialog mid-request) still blocks lower dialogs & page back
      return { handled: true, closedId: null };
    }
    top.onClose?.();
    return { handled: true, closedId: top.id };
  };

  const size = () => stack.length;

  return {
    register,
    unregister,
    getTopRawEntry,
    getTopEntry,
    handleEscape,
    size,
  };
}

export const globalEscapeStack = createEscapeStack();

function isVisibleOverlayElement(el) {
  if (!el || !(el instanceof HTMLElement) || !el.isConnected) return false;
  if (el.getAttribute("aria-hidden") === "true") return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.pointerEvents === "none" ||
    parseFloat(style.opacity || "1") === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function hasFallbackOpenOverlay(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return false;

  const explicitOverlays = doc.querySelectorAll(FALLBACK_OVERLAY_SELECTOR);
  for (const el of explicitOverlays) {
    if (isVisibleOverlayElement(el)) return true;
  }

  // Detect custom inline fixed full-screen modal overlays that might lack role="dialog"
  const fixedOverlays = doc.querySelectorAll(".fixed.inset-0");
  for (const el of fixedOverlays) {
    if (!isVisibleOverlayElement(el)) continue;
    if (
      el.closest('[data-toast], .Toastify, [role="status"]') ||
      el.id === "app-loader" ||
      el.hasAttribute("data-escape-overlay-ignore")
    ) {
      continue;
    }
    const style = window.getComputedStyle(el);
    const zIndex = Number(style.zIndex);
    if (!Number.isNaN(zIndex) && zIndex >= 40) {
      return true;
    }
  }

  return false;
}

export function shouldNavigateBackOnEscape({
  pathname = "/",
  hasRegisteredOverlay = false,
  hasDomOverlay = false,
  defaultPrevented = false,
} = {}) {
  if (defaultPrevented || hasRegisteredOverlay || hasDomOverlay) return false;
  if (isRootOrAuthEscapeBlocked(pathname)) return false;
  return true;
}

export function resolveSafeEscapeBackTarget({
  pathname = "/",
  historyIdx = 0,
  previousSafePath = null,
} = {}) {
  const norm = normalizePath(pathname);
  if (isRootOrAuthEscapeBlocked(norm)) {
    return { type: "none" };
  }

  if (historyIdx > 0 && previousSafePath && !isAuthOrBootPath(previousSafePath)) {
    return { type: "history" };
  }

  // Deep-link / direct-URL hierarchical parent fallbacks when tab history has no prior entry
  const ledgerAccountMatch = norm.match(/^\/finance\/ledger\/([^/]+)\/groups\/([^/]+)\/accounts\/[^/]+$/);
  if (ledgerAccountMatch) {
    return {
      type: "path",
      to: `/finance/ledger/${ledgerAccountMatch[1]}/groups/${ledgerAccountMatch[2]}`,
    };
  }

  const ledgerGroupMatch = norm.match(/^\/finance\/ledger\/([^/]+)\/groups\/[^/]+$/);
  if (ledgerGroupMatch) {
    return { type: "path", to: `/finance/ledger/${ledgerGroupMatch[1]}` };
  }

  if (/^\/finance\/ledger\/[^/]+$/.test(norm)) {
    return { type: "path", to: "/finance/ledger" };
  }

  const actionSubMatch = norm.match(/^(.+?)\/(create|new|edit|invite|invitations)$/);
  if (actionSubMatch && !isAuthOrBootPath(actionSubMatch[1])) {
    return { type: "path", to: actionSubMatch[1] };
  }

  const segments = norm.split("/").filter(Boolean);
  if (segments.length >= 2) {
    const parentPath = `/${segments.slice(0, -1).join("/")}`;
    if (!isAuthOrBootPath(parentPath)) {
      return { type: "path", to: parentPath };
    }
  }

  return { type: "none" };
}

export function attachGlobalEscapeCoordinator(getBackHandler) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const escapeSnapshots = new WeakMap();

  const onKeyDownCapture = (event) => {
    if (event.key !== "Escape") return;
    escapeSnapshots.set(event, {
      hadRegistered: Boolean(globalEscapeStack.getTopRawEntry()),
      hadDomOverlay: hasFallbackOpenOverlay(document),
    });
  };

  const onKeyDownBubble = (event) => {
    if (event.key !== "Escape") return;

    const snapshot = escapeSnapshots.get(event);

    // 1. If an inner widget/searchbar already handled Escape (e.g. clearing search text or closing an inline autocomplete dropdown)
    if (event.defaultPrevented) {
      return;
    }

    // 2. LIFO stack always handles topmost registered overlay first (even if nested over other overlays)
    const topRegistered = globalEscapeStack.getTopRawEntry();
    if (topRegistered) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      globalEscapeStack.handleEscape();
      return;
    }

    // 3. Fallback safety: if an unregistered overlay/dropdown was open before handlers ran, block back navigation
    if (
      snapshot?.hadRegistered ||
      snapshot?.hadDomOverlay ||
      hasFallbackOpenOverlay(document)
    ) {
      event.preventDefault();
      return;
    }

    // 4. Zero overlays open -> navigate back safely
    getBackHandler?.(event);
  };

  window.addEventListener("keydown", onKeyDownCapture, true);
  window.addEventListener("keydown", onKeyDownBubble, false);

  return () => {
    window.removeEventListener("keydown", onKeyDownCapture, true);
    window.removeEventListener("keydown", onKeyDownBubble, false);
  };
}
