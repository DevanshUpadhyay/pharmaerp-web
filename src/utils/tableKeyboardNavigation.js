// pharmaerp-web/src/utils/tableKeyboardNavigation.js

export const TABLE_LOAD_MORE_EVENT = "pharma-erp:table-load-more";
export const DESKTOP_SIDEBAR_COLLAPSE_EVENT = "pharma-erp:collapse-desktop-sidebar";

const NON_TYPING_INPUT_TYPES = new Set([
  "button",
  "submit",
  "reset",
  "checkbox",
  "radio",
  "file",
  "range",
  "color",
  "image",
]);

const DROPDOWN_SELECTOR =
  '[role="listbox"]:not([aria-hidden="true"]), [role="menu"]:not([aria-hidden="true"]), [data-select-open="true"]';

const DIALOG_SELECTOR =
  '[role="dialog"], [aria-modal="true"], [data-modal-open="true"]';

const CUSTOM_TYPING_SELECTOR = '[data-custom-typing="true"]';
const DESKTOP_SIDEBAR_SELECTOR = '[data-desktop-sidebar="true"]';

export function isDesktopSidebarElement(element) {
  if (!element) return false;
  return Boolean(
    element.closest?.(DESKTOP_SIDEBAR_SELECTOR) ||
      element.getAttribute?.("data-desktop-sidebar") === "true" ||
      element.dataset?.desktopSidebar === "true",
  );
}

export function requestDesktopSidebarCollapse(
  env = typeof window !== "undefined" ? window : globalThis,
) {
  const CustomEventCtor = env?.CustomEvent || CustomEvent;
  if (
    typeof env?.dispatchEvent !== "function" ||
    typeof CustomEventCtor !== "function"
  ) {
    return false;
  }
  env.dispatchEvent(new CustomEventCtor(DESKTOP_SIDEBAR_COLLAPSE_EVENT));
  return true;
}

export function releaseSidebarFocusAndCollapse(
  activeElement,
  env = typeof window !== "undefined" ? window : globalThis,
) {
  if (isDesktopSidebarElement(activeElement)) {
    activeElement.blur?.();
  }
  return requestDesktopSidebarCollapse(env);
}

export function isTableSearchElement(element) {
  if (!element) return false;
  return (
    element.getAttribute?.("data-table-search") === "true" ||
    element.dataset?.tableSearch === "true"
  );
}

export function isTypingElement(element) {
  if (!element) return false;
  const tagName = String(element.tagName || "").toUpperCase();
  if (tagName === "TEXTAREA" || tagName === "SELECT") return true;
  if (element.isContentEditable) return true;
  if (element.getAttribute?.("role") === "textbox") return true;

  if (tagName === "INPUT") {
    const inputType = String(element.type || "text").toLowerCase();
    return !NON_TYPING_INPUT_TYPES.has(inputType);
  }

  return false;
}

export function shouldHandleTableArrowKey({
  key,
  defaultPrevented = false,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  activeElement = null,
  hasOpenDropdown = false,
  hasBlockingOverlay = false,
} = {}) {
  if (key !== "ArrowDown" && key !== "ArrowUp") return false;
  if (defaultPrevented || altKey || ctrlKey || metaKey) return false;
  if (hasOpenDropdown || hasBlockingOverlay) return false;

  if (isTypingElement(activeElement) && !isTableSearchElement(activeElement)) {
    return false;
  }

  return true;
}

export function shouldHandleTableEnterKey({
  key,
  defaultPrevented = false,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  activeElement = null,
  hasOpenDropdown = false,
  hasBlockingOverlay = false,
  hasActiveRow = false,
} = {}) {
  if (key !== "Enter" || !hasActiveRow) return false;
  if (defaultPrevented || altKey || ctrlKey || metaKey) return false;
  if (hasOpenDropdown || hasBlockingOverlay) return false;

  if (activeElement) {
    const tagName = String(activeElement.tagName || "").toUpperCase();
    const role = String(activeElement.getAttribute?.("role") || "").toLowerCase();
    const isSidebarNavLink =
      tagName === "A" &&
      activeElement.hasAttribute?.("href") &&
      isDesktopSidebarElement(activeElement);
    if (
      !isSidebarNavLink &&
      (tagName === "BUTTON" ||
        tagName === "SELECT" ||
        tagName === "TEXTAREA" ||
        (tagName === "A" && activeElement.hasAttribute?.("href")) ||
        role === "button")
    ) {
      return false;
    }
    if (tagName === "INPUT" && !isTableSearchElement(activeElement)) {
      return false;
    }
  }

  return true;
}

export function shouldHandleTypeToSearch({
  key,
  defaultPrevented = false,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  isComposing = false,
  activeElement = null,
  hasCustomTyping = false,
  hasBlockingOverlay = false,
} = {}) {
  if (defaultPrevented || altKey || ctrlKey || metaKey || isComposing) {
    return false;
  }
  if (hasCustomTyping || hasBlockingOverlay) return false;
  if (typeof key !== "string" || key.length !== 1) return false;
  if (key === "?" || key === "Dead" || key === "Process" || /^\s$/.test(key)) {
    return false;
  }

  if (isTableSearchElement(activeElement)) return false;
  if (isTypingElement(activeElement)) return false;

  return true;
}

function applyControlledInputValue(
  input,
  nextValue,
  env = typeof window !== "undefined" ? window : globalThis,
) {
  input.focus?.({ preventScroll: true });

  const proto = env?.HTMLInputElement?.prototype;
  const descriptor = proto
    ? Object.getOwnPropertyDescriptor(proto, "value")
    : null;

  if (descriptor?.set) {
    descriptor.set.call(input, nextValue);
  } else {
    input.value = nextValue;
  }

  try {
    input.setSelectionRange?.(nextValue.length, nextValue.length);
  } catch {
    // Ignore selection errors on non-selectable input types
  }

  const EventCtor = env?.Event || Event;
  input.dispatchEvent?.(new EventCtor("input", { bubbles: true }));
  return true;
}

export function appendTypedCharacterToInput(
  input,
  char,
  env = typeof window !== "undefined" ? window : globalThis,
) {
  if (!input || typeof char !== "string" || char.length !== 1) return false;
  const prevValue = String(input.value ?? "");
  return applyControlledInputValue(input, `${prevValue}${char}`, env);
}

export function shouldHandleBackspaceToSearch({
  key,
  defaultPrevented = false,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  isComposing = false,
  activeElement = null,
  hasCustomTyping = false,
  hasBlockingOverlay = false,
  searchInputValue = "",
} = {}) {
  if (key !== "Backspace") return false;
  if (defaultPrevented || altKey || ctrlKey || metaKey || isComposing) {
    return false;
  }
  if (hasCustomTyping || hasBlockingOverlay) return false;
  if (isTableSearchElement(activeElement) || isTypingElement(activeElement)) {
    return false;
  }
  return String(searchInputValue || "").length > 0;
}

export function backspaceCharacterFromInput(
  input,
  env = typeof window !== "undefined" ? window : globalThis,
) {
  if (!input) return false;
  const prevValue = String(input.value ?? "");
  if (prevValue.length === 0) return false;
  return applyControlledInputValue(input, prevValue.slice(0, -1), env);
}

export function computeNextRowIndex({
  currentIndex = -1,
  rowCount = 0,
  direction = "down",
} = {}) {
  if (rowCount <= 0) return -1;

  if (direction === "down") {
    if (currentIndex < 0) return 0;
    return Math.min(rowCount - 1, currentIndex + 1);
  }

  if (direction === "up") {
    if (currentIndex <= 0) return 0;
    return Math.max(0, currentIndex - 1);
  }

  return currentIndex;
}

export function shouldTriggerInfiniteLoadMore({
  nextIndex = -1,
  rowCount = 0,
  hasMore = false,
  isLoading = false,
} = {}) {
  if (!hasMore || isLoading || rowCount <= 0 || nextIndex < 0) return false;
  return nextIndex >= rowCount - 2;
}

export function computeScrollAdjustment({
  containerTop,
  containerBottom,
  rowTop,
  rowBottom,
  stickyHeaderHeight = 0,
} = {}) {
  const visibleTop = containerTop + stickyHeaderHeight;
  if (rowTop < visibleTop) {
    return rowTop - visibleTop - 2;
  }
  if (rowBottom > containerBottom) {
    return rowBottom - containerBottom + 4;
  }
  return 0;
}

function isVisibleElement(el) {
  if (!el || !(el instanceof HTMLElement) || !el.isConnected) return false;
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

function getTopVisibleOverlay() {
  const dialogs = Array.from(document.querySelectorAll(DIALOG_SELECTOR)).filter(
    isVisibleElement,
  );
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
}

function hasVisibleOpenDropdown() {
  const menus = document.querySelectorAll(DROPDOWN_SELECTOR);
  for (const menu of menus) {
    if (isVisibleElement(menu)) return true;
  }
  return false;
}

function getNavigableRows(table) {
  if (!table) return [];
  const tbody = table.tBodies?.[0] || table.querySelector("tbody");
  if (!tbody) return [];

  const headerColCount =
    table.tHead?.rows?.[0]?.cells?.length ||
    table.querySelector("thead tr")?.children?.length ||
    0;

  return Array.from(tbody.rows || []).filter((tr) => {
    if (!tr || !isVisibleElement(tr)) return false;
    if (
      tr.hasAttribute("data-table-empty-row") ||
      tr.hasAttribute("data-table-loading-row") ||
      tr.classList.contains("animate-pulse")
    ) {
      return false;
    }

    // Ignore full-width loading/empty placeholder rows that lack explicit markers
    if (
      headerColCount > 1 &&
      tr.children.length === 1 &&
      Number(tr.children[0]?.colSpan || 1) > 1
    ) {
      return false;
    }

    return true;
  });
}

function findScrollContainerForTable(table) {
  if (!table) return null;

  // Pass 1: Nearest ancestor that is actively vertically scrollable
  let current = table.parentElement;
  while (current && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    if (
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      current.scrollHeight > current.clientHeight + 2
    ) {
      return current;
    }
    current = current.parentElement;
  }

  // Pass 2: Fall back to an explicit table scroll container even before overflow occurs
  const explicitContainer = table.closest(
    '[data-react-overlay-scroll="true"], .MuiTableContainer-root, div.overflow-y-auto, [data-table-scroll="true"]',
  );
  if (explicitContainer instanceof HTMLElement) {
    return explicitContainer;
  }

  return null;
}

function findInfiniteScrollForTable(table, scrollContainer) {
  const roots = [
    scrollContainer,
    table.parentElement,
    scrollContainer?.parentElement,
    table.closest('[data-react-overlay-scroll="true"]'),
    table.closest(".flex-col"),
  ].filter(Boolean);

  for (const root of roots) {
    const el = root.querySelector?.('[data-infinite-scroll="true"]');
    if (el instanceof HTMLElement && el.isConnected) {
      const style = window.getComputedStyle(el);
      if (style.display !== "none" && style.visibility !== "hidden") {
        return el;
      }
    }
  }

  return null;
}

function resolveActiveContext() {
  const topOverlay = getTopVisibleOverlay();
  const root = topOverlay || document;

  const tables = Array.from(root.querySelectorAll("table")).filter((table) => {
    if (!isVisibleElement(table)) return false;
    if (table.closest('[data-kbd-nav-ignore="true"]')) return false;
    return Boolean(table.tBodies?.[0] || table.querySelector("tbody"));
  });

  if (topOverlay && tables.length === 0) {
    return {
      hasBlockingOverlay: true,
      hasCustomTyping: false,
      root,
      table: null,
      scrollContainer: null,
      infiniteScrollEl: null,
      rows: [],
    };
  }

  // Prefer the largest visible table (or primary table with navigable rows)
  let selectedTable = null;
  let selectedRows = [];
  for (const table of tables) {
    const rows = getNavigableRows(table);
    if (!selectedTable || rows.length > selectedRows.length) {
      selectedTable = table;
      selectedRows = rows;
    }
  }

  const scrollContainer = selectedTable
    ? findScrollContainerForTable(selectedTable)
    : null;
  const infiniteScrollEl = selectedTable
    ? findInfiniteScrollForTable(selectedTable, scrollContainer)
    : null;

  const customTypingEl =
    root instanceof Document
      ? document.querySelector(CUSTOM_TYPING_SELECTOR)
      : root.closest?.(CUSTOM_TYPING_SELECTOR) ||
        root.querySelector?.(CUSTOM_TYPING_SELECTOR);

  return {
    hasBlockingOverlay: false,
    hasCustomTyping: Boolean(customTypingEl && isVisibleElement(customTypingEl)),
    root,
    table: selectedTable,
    scrollContainer,
    infiniteScrollEl,
    rows: selectedRows,
  };
}

export function findTableSearchInput(root = document) {
  const candidates = Array.from(
    root.querySelectorAll('input[data-table-search="true"]'),
  );
  for (const input of candidates) {
    if (input instanceof HTMLInputElement && !input.disabled && !input.readOnly) {
      if (isVisibleElement(input)) return input;
    }
  }
  return null;
}

function getStickyHeaderHeight(table, containerRect) {
  if (!table) return 0;
  const thead = table.tHead || table.querySelector("thead");
  if (!thead) return 0;
  const style = window.getComputedStyle(thead);
  const firstTh = thead.querySelector("th");
  const thStyle = firstTh ? window.getComputedStyle(firstTh) : null;
  const isSticky =
    style.position === "sticky" || thStyle?.position === "sticky";
  if (!isSticky) return 0;

  const theadRect = thead.getBoundingClientRect();
  if (theadRect.top <= containerRect.top + 4) {
    return theadRect.height;
  }
  return 0;
}

function scrollRowIntoClearView(table, scrollContainer, row) {
  if (!row) return;

  if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight + 2) {
    const containerRect = scrollContainer.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const stickyHeaderHeight = getStickyHeaderHeight(table, containerRect);
    const delta = computeScrollAdjustment({
      containerTop: containerRect.top,
      containerBottom: containerRect.bottom,
      rowTop: rowRect.top,
      rowBottom: rowRect.bottom,
      stickyHeaderHeight,
    });

    if (delta !== 0) {
      scrollContainer.scrollTop += delta;
    }
    return;
  }

  row.scrollIntoView({ block: "nearest", behavior: "auto" });
}

export function initAllTableKeyboardNavigation() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const tableStates = new WeakMap();
  let lastActiveTable = null;
  let lastActiveRow = null;
  let lastPendingStepDownAt = 0;

  const clearRowHighlight = () => {
    if (lastActiveRow && lastActiveRow.isConnected) {
      lastActiveRow.removeAttribute("data-kbd-active");
    }
    lastActiveRow = null;
  };

  const applyRowHighlight = (table, row, index) => {
    if (lastActiveRow && lastActiveRow !== row && lastActiveRow.isConnected) {
      lastActiveRow.removeAttribute("data-kbd-active");
    }
    if (row) {
      row.setAttribute("data-kbd-active", "true");
      lastActiveRow = row;
      lastActiveTable = table;
      tableStates.set(table, {
        index,
        rowCount: getNavigableRows(table).length,
        activeRowEl: row,
      });
    } else {
      lastActiveRow = null;
      if (table) {
        tableStates.set(table, { index: -1, rowCount: 0, activeRowEl: null });
      }
    }
  };

  const maybeLoadMore = (infiniteScrollEl, nextIndex, rowCount) => {
    if (!infiniteScrollEl) return false;
    const hasMore = infiniteScrollEl.getAttribute("data-has-more") === "true";
    const isLoading =
      infiniteScrollEl.getAttribute("data-is-loading") === "true";

    if (
      shouldTriggerInfiniteLoadMore({
        nextIndex,
        rowCount,
        hasMore,
        isLoading,
      })
    ) {
      infiniteScrollEl.dispatchEvent(
        new CustomEvent(TABLE_LOAD_MORE_EVENT, { bubbles: true }),
      );
      return true;
    }
    return hasMore;
  };

  const handleKeyDown = (event) => {
    const context = resolveActiveContext();
    const activeElement = document.activeElement;
    const hasOpenDropdown = hasVisibleOpenDropdown();

    if (context.hasBlockingOverlay) return;

    // 1. ArrowDown / ArrowUp table row navigation
    if (
      shouldHandleTableArrowKey({
        key: event.key,
        defaultPrevented: event.defaultPrevented,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        activeElement,
        hasOpenDropdown,
        hasBlockingOverlay: context.hasBlockingOverlay,
      })
    ) {
      const { table, rows, scrollContainer, infiniteScrollEl } = context;
      if (!table || rows.length === 0) return;

      event.preventDefault();
      releaseSidebarFocusAndCollapse(activeElement);

      const state = tableStates.get(table);
      let currentIndex = -1;
      if (state?.activeRowEl && state.activeRowEl.isConnected) {
        currentIndex = rows.indexOf(state.activeRowEl);
      }

      const direction = event.key === "ArrowDown" ? "down" : "up";
      const nextIndex = computeNextRowIndex({
        currentIndex,
        rowCount: rows.length,
        direction,
      });

      if (nextIndex >= 0 && rows[nextIndex]) {
        applyRowHighlight(table, rows[nextIndex], nextIndex);
        scrollRowIntoClearView(table, scrollContainer, rows[nextIndex]);

        if (direction === "down") {
          const hasMore =
            infiniteScrollEl?.getAttribute("data-has-more") === "true";
          maybeLoadMore(infiniteScrollEl, nextIndex, rows.length);
          if (hasMore && currentIndex === rows.length - 1) {
            lastPendingStepDownAt = Date.now();
          } else {
            lastPendingStepDownAt = 0;
          }
        } else {
          lastPendingStepDownAt = 0;
        }
      }
      return;
    }

    // 2. Enter key on highlighted row
    const currentState = context.table ? tableStates.get(context.table) : null;
    const activeRow =
      currentState?.activeRowEl && currentState.activeRowEl.isConnected
        ? currentState.activeRowEl
        : null;

    if (
      shouldHandleTableEnterKey({
        key: event.key,
        defaultPrevented: event.defaultPrevented,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        activeElement,
        hasOpenDropdown,
        hasBlockingOverlay: context.hasBlockingOverlay,
        hasActiveRow: Boolean(activeRow),
      })
    ) {
      event.preventDefault();
      releaseSidebarFocusAndCollapse(activeElement);
      activeRow.click();
      return;
    }

    // 3. Out-of-focus Backspace deletes last char when table search bar has existing text
    if (
      event.key === "Backspace" &&
      !event.defaultPrevented &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.isComposing
    ) {
      const searchInput = findTableSearchInput(context.root);
      if (
        searchInput &&
        shouldHandleBackspaceToSearch({
          key: event.key,
          defaultPrevented: event.defaultPrevented,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          isComposing: event.isComposing,
          activeElement,
          hasCustomTyping: context.hasCustomTyping,
          hasBlockingOverlay: context.hasBlockingOverlay,
          searchInputValue: searchInput.value,
        })
      ) {
        event.preventDefault();
        lastPendingStepDownAt = 0;
        releaseSidebarFocusAndCollapse(activeElement);
        backspaceCharacterFromInput(searchInput);
        return;
      }
    }

    // 4. Instant type-to-search into the active page's filter search bar
    if (
      shouldHandleTypeToSearch({
        key: event.key,
        defaultPrevented: event.defaultPrevented,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        isComposing: event.isComposing,
        activeElement,
        hasCustomTyping: context.hasCustomTyping,
        hasBlockingOverlay: context.hasBlockingOverlay,
      })
    ) {
      const searchInput = findTableSearchInput(context.root);
      if (searchInput) {
        event.preventDefault();
        lastPendingStepDownAt = 0;
        releaseSidebarFocusAndCollapse(activeElement);
        appendTypedCharacterToInput(searchInput, event.key);
        return;
      }
    }

    // 5. Collapse expanded sidebar when interacting with search/inputs or pressing Backspace / back-arrow keys
    if (
      !event.defaultPrevented &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.isComposing &&
      !hasOpenDropdown &&
      (event.key === "Backspace" ||
        event.key === "ArrowLeft" ||
        (typeof event.key === "string" &&
          event.key.length === 1 &&
          isTypingElement(activeElement) &&
          !isDesktopSidebarElement(activeElement)))
    ) {
      releaseSidebarFocusAndCollapse(activeElement);
    }
  };

  const handlePointerDown = (event) => {
    const tr = event.target?.closest?.("tbody tr");
    if (!tr) return;
    const table = tr.closest?.("table");
    if (!table || table.closest?.('[data-kbd-nav-ignore="true"]')) return;
    const rows = getNavigableRows(table);
    const idx = rows.indexOf(tr);
    if (idx >= 0) {
      applyRowHighlight(table, tr, idx);
    }
  };

  // Sync active row state after table mutations (re-filter reset vs infinite append advance)
  const syncAfterMutation = () => {
    if (!lastActiveTable || !lastActiveTable.isConnected) {
      clearRowHighlight();
      lastActiveTable = null;
      lastPendingStepDownAt = 0;
      return;
    }

    const state = tableStates.get(lastActiveTable);
    if (!state) return;

    const rows = getNavigableRows(lastActiveTable);

    // If active row disappeared (filter reset, search change, page switch), reset index cleanly
    if (state.activeRowEl && !state.activeRowEl.isConnected) {
      clearRowHighlight();
      tableStates.set(lastActiveTable, {
        index: -1,
        rowCount: rows.length,
        activeRowEl: null,
      });
      lastPendingStepDownAt = 0;
      return;
    }

    // If rows appended via infinite scroll while waiting at the bottom, step into first newly loaded row
    if (
      lastPendingStepDownAt &&
      Date.now() - lastPendingStepDownAt < 5000 &&
      rows.length > state.rowCount &&
      state.index >= 0
    ) {
      const nextIndex = Math.min(rows.length - 1, state.index + 1);
      const scrollContainer = findScrollContainerForTable(lastActiveTable);
      applyRowHighlight(lastActiveTable, rows[nextIndex], nextIndex);
      scrollRowIntoClearView(lastActiveTable, scrollContainer, rows[nextIndex]);
      lastPendingStepDownAt = 0;
      return;
    }

    if (rows.length !== state.rowCount) {
      tableStates.set(lastActiveTable, {
        ...state,
        rowCount: rows.length,
      });
    }
  };

  const mutationObserver = new MutationObserver(() => {
    syncAfterMutation();
  });

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  window.addEventListener("keydown", handleKeyDown, false);
  document.addEventListener("pointerdown", handlePointerDown, true);

  return () => {
    window.removeEventListener("keydown", handleKeyDown, false);
    document.removeEventListener("pointerdown", handlePointerDown, true);
    mutationObserver.disconnect();
    clearRowHighlight();
  };
}
