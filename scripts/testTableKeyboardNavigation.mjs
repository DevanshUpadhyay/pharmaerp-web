import assert from "node:assert/strict";

import {
  TABLE_LOAD_MORE_EVENT,
  DESKTOP_SIDEBAR_COLLAPSE_EVENT,
  isTypingElement,
  isTableSearchElement,
  isDesktopSidebarElement,
  shouldHandleTableArrowKey,
  shouldHandleTableEnterKey,
  shouldHandleTypeToSearch,
  computeNextRowIndex,
  shouldTriggerInfiniteLoadMore,
  computeScrollAdjustment,
  appendTypedCharacterToInput,
  shouldHandleBackspaceToSearch,
  backspaceCharacterFromInput,
  requestDesktopSidebarCollapse,
  releaseSidebarFocusAndCollapse,
} from "../src/utils/tableKeyboardNavigation.js";

const mockEl = ({
  tagName = "DIV",
  type = "",
  isContentEditable = false,
  role = "",
  tableSearch = false,
  disabled = false,
  readOnly = false,
  hasHref = false,
} = {}) => ({
  tagName,
  type,
  isContentEditable,
  disabled,
  readOnly,
  getAttribute: (name) => {
    if (name === "role") return role || null;
    if (name === "data-table-search") return tableSearch ? "true" : null;
    if (name === "href") return hasHref ? "/link" : null;
    return null;
  },
  hasAttribute: (name) => {
    if (name === "data-table-search") return tableSearch;
    if (name === "href") return hasHref;
    return false;
  },
  dataset: tableSearch ? { tableSearch: "true" } : {},
});

  const run = () => {
  assert.equal(TABLE_LOAD_MORE_EVENT, "pharma-erp:table-load-more");
  assert.equal(
    DESKTOP_SIDEBAR_COLLAPSE_EVENT,
    "pharma-erp:collapse-desktop-sidebar",
  );

  // 1. Typing & table search element classification
  const searchInput = mockEl({ tagName: "INPUT", type: "text", tableSearch: true });
  const genericInput = mockEl({ tagName: "INPUT", type: "text" });
  const dateInput = mockEl({ tagName: "INPUT", type: "date" });
  const checkbox = mockEl({ tagName: "INPUT", type: "checkbox" });
  const button = mockEl({ tagName: "BUTTON" });
  const select = mockEl({ tagName: "SELECT" });
  const textarea = mockEl({ tagName: "TEXTAREA" });
  const rowEl = mockEl({ tagName: "TR" });
  const linkEl = mockEl({ tagName: "A", hasHref: true });

  assert.equal(isTableSearchElement(searchInput), true);
  assert.equal(isTableSearchElement(genericInput), false);
  assert.equal(isTypingElement(genericInput), true);
  assert.equal(isTypingElement(dateInput), true);
  assert.equal(isTypingElement(textarea), true);
  assert.equal(isTypingElement(select), true);
  assert.equal(isTypingElement(checkbox), false);
  assert.equal(isTypingElement(button), false);
  assert.equal(isTypingElement(rowEl), false);

  // 2. ArrowUp / ArrowDown guard rails (works from body, row, button, AND table search box; yields to selects/dropdowns/modals/defaultPrevented)
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: rowEl,
    }),
    true,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: searchInput,
    }),
    true,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowUp",
      activeElement: searchInput,
    }),
    true,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: genericInput,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: select,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: searchInput,
      hasOpenDropdown: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: rowEl,
      hasBlockingOverlay: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      activeElement: rowEl,
      defaultPrevented: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableArrowKey({
      key: "ArrowDown",
      altKey: true,
      activeElement: rowEl,
    }),
    false,
  );

  // 3. Enter key activation on highlighted rows
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: searchInput,
    }),
    true,
  );
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: rowEl,
    }),
    true,
  );
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: false,
      activeElement: searchInput,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: button,
    }),
    false,
  );
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: linkEl,
    }),
    false,
  );
  // Enter MUST still activate the highlighted table row if focus remained on a sidebar nav link
  const sidebarLinkEl = {
    ...linkEl,
    closest: (sel) => (sel === '[data-desktop-sidebar="true"]' ? {} : null),
  };
  assert.equal(isDesktopSidebarElement(sidebarLinkEl), true);
  assert.equal(isDesktopSidebarElement(linkEl), false);
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: sidebarLinkEl,
    }),
    true,
  );
  // Enter on a sidebar accordion <button> must still toggle the sidebar group rather than clicking table row
  const sidebarAccordionBtn = {
    ...button,
    closest: (sel) => (sel === '[data-desktop-sidebar="true"]' ? {} : null),
  };
  assert.equal(
    shouldHandleTableEnterKey({
      key: "Enter",
      hasActiveRow: true,
      activeElement: sidebarAccordionBtn,
    }),
    false,
  );

  // 4. Instant type-to-search guard rails
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      activeElement: rowEl,
    }),
    true,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "7",
      activeElement: button,
    }),
    true,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: " ",
      activeElement: button,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "?",
      activeElement: rowEl,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      ctrlKey: true,
      activeElement: rowEl,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      altKey: true,
      activeElement: rowEl,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      activeElement: searchInput,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      activeElement: genericInput,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      activeElement: rowEl,
      hasCustomTyping: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      activeElement: rowEl,
      hasBlockingOverlay: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleTypeToSearch({
      key: "a",
      isComposing: true,
      activeElement: rowEl,
    }),
    false,
  );

  // 4b. Deterministic character append with native prototype setter & input event dispatch
  {
    let nativeValue = "ab";
    let focused = false;
    let selectionRange = null;
    const dispatched = [];
    const proto = {
      value: "",
    };
    Object.defineProperty(proto, "value", {
      set(val) {
        nativeValue = val;
      },
    });
    const fakeInput = {
      value: "ab",
      focus: () => {
        focused = true;
      },
      setSelectionRange: (start, end) => {
        selectionRange = [start, end];
      },
      dispatchEvent: (ev) => {
        dispatched.push(ev.type);
        return true;
      },
    };
    const fakeEnv = {
      HTMLInputElement: { prototype: proto },
      Event: class FakeEvent {
        constructor(type) {
          this.type = type;
        }
      },
    };

    const updated = appendTypedCharacterToInput(fakeInput, "c", fakeEnv);
    assert.equal(updated, true);
    assert.equal(focused, true);
    assert.equal(nativeValue, "abc");
    assert.deepEqual(selectionRange, [3, 3]);
    assert.deepEqual(dispatched, ["input"]);
  }

  // 4c. Out-of-focus Backspace deletes last char only when search box is non-empty and unfocused
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: rowEl,
      searchInputValue: "Axis",
    }),
    true,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: button,
      searchInputValue: "A",
    }),
    true,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: rowEl,
      searchInputValue: "",
    }),
    false,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: searchInput,
      searchInputValue: "Axis",
    }),
    false,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: genericInput,
      searchInputValue: "Axis",
    }),
    false,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: rowEl,
      searchInputValue: "Axis",
      hasBlockingOverlay: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleBackspaceToSearch({
      key: "Backspace",
      activeElement: rowEl,
      searchInputValue: "Axis",
      hasCustomTyping: true,
    }),
    false,
  );

  // 4d. Deterministic Backspace removal focuses search bar and removes last char
  {
    let nativeValue = "Axis";
    let focused = false;
    let selectionRange = null;
    const dispatched = [];
    const proto = { value: "" };
    Object.defineProperty(proto, "value", {
      set(val) {
        nativeValue = val;
      },
    });
    const fakeInput = {
      value: "Axis",
      focus: () => {
        focused = true;
      },
      setSelectionRange: (start, end) => {
        selectionRange = [start, end];
      },
      dispatchEvent: (ev) => {
        dispatched.push(ev.type);
        return true;
      },
    };
    const fakeEnv = {
      HTMLInputElement: { prototype: proto },
      Event: class FakeEvent {
        constructor(type) {
          this.type = type;
        }
      },
    };

    const deleted = backspaceCharacterFromInput(fakeInput, fakeEnv);
    assert.equal(deleted, true);
    assert.equal(focused, true);
    assert.equal(nativeValue, "Axi");
    assert.deepEqual(selectionRange, [3, 3]);
    assert.deepEqual(dispatched, ["input"]);
    assert.equal(backspaceCharacterFromInput({ value: "" }, fakeEnv), false);
  }

  // 5. Next row index progression & infinite scroll trigger calculation
  assert.equal(computeNextRowIndex({ currentIndex: -1, rowCount: 10, direction: "down" }), 0);
  assert.equal(computeNextRowIndex({ currentIndex: 0, rowCount: 10, direction: "down" }), 1);
  assert.equal(computeNextRowIndex({ currentIndex: 9, rowCount: 10, direction: "down" }), 9);
  assert.equal(computeNextRowIndex({ currentIndex: -1, rowCount: 10, direction: "up" }), 0);
  assert.equal(computeNextRowIndex({ currentIndex: 0, rowCount: 10, direction: "up" }), 0);
  assert.equal(computeNextRowIndex({ currentIndex: 4, rowCount: 10, direction: "up" }), 3);
  assert.equal(computeNextRowIndex({ currentIndex: -1, rowCount: 0, direction: "down" }), -1);

  assert.equal(
    shouldTriggerInfiniteLoadMore({ nextIndex: 7, rowCount: 10, hasMore: true, isLoading: false }),
    false,
  );
  assert.equal(
    shouldTriggerInfiniteLoadMore({ nextIndex: 8, rowCount: 10, hasMore: true, isLoading: false }),
    true,
  );
  assert.equal(
    shouldTriggerInfiniteLoadMore({ nextIndex: 9, rowCount: 10, hasMore: true, isLoading: false }),
    true,
  );
  assert.equal(
    shouldTriggerInfiniteLoadMore({ nextIndex: 9, rowCount: 10, hasMore: false, isLoading: false }),
    false,
  );
  assert.equal(
    shouldTriggerInfiniteLoadMore({ nextIndex: 9, rowCount: 10, hasMore: true, isLoading: true }),
    false,
  );

  // 6. Scroll clearance math respecting sticky table header height
  // Case A: Row is hidden behind a 40px sticky thead -> scroll up to keep row 2px below thead
  assert.equal(
    computeScrollAdjustment({
      containerTop: 100,
      containerBottom: 500,
      rowTop: 120,
      rowBottom: 170,
      stickyHeaderHeight: 40,
    }),
    -22,
  );
  // Case B: Row overflows below bottom of viewport -> scroll down with 4px breathing room
  assert.equal(
    computeScrollAdjustment({
      containerTop: 100,
      containerBottom: 500,
      rowTop: 470,
      rowBottom: 520,
      stickyHeaderHeight: 40,
    }),
    24,
  );
  // Case C: Row already visible below header and above bottom -> 0 adjustment
  assert.equal(
    computeScrollAdjustment({
      containerTop: 100,
      containerBottom: 500,
      rowTop: 200,
      rowBottom: 250,
      stickyHeaderHeight: 40,
    }),
    0,
  );

  // 7. Releasing sidebar focus & dispatching auto-collapse event
  {
    let blurred = false;
    const dispatchedEvents = [];
    const sidebarLink = {
      ...sidebarLinkEl,
      blur: () => {
        blurred = true;
      },
    };
    const fakeEnv = {
      dispatchEvent: (ev) => {
        dispatchedEvents.push(ev.type);
        return true;
      },
      CustomEvent: class FakeCustomEvent {
        constructor(type) {
          this.type = type;
        }
      },
    };

    releaseSidebarFocusAndCollapse(sidebarLink, fakeEnv);
    assert.equal(blurred, true);
    assert.deepEqual(dispatchedEvents, [DESKTOP_SIDEBAR_COLLAPSE_EVENT]);

    // Non-sidebar elements should NOT be blurred, only sidebar collapse requested
    let rowBlurred = false;
    const activeRow = {
      ...rowEl,
      blur: () => {
        rowBlurred = true;
      },
    };
    releaseSidebarFocusAndCollapse(activeRow, fakeEnv);
    assert.equal(rowBlurred, false);
    assert.equal(dispatchedEvents.length, 2);

    assert.equal(requestDesktopSidebarCollapse(fakeEnv), true);
    assert.equal(dispatchedEvents.length, 3);
  }

  console.log("testTableKeyboardNavigation: ALL ASSERTIONS PASSED");
};

run();
