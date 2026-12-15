import assert from "node:assert/strict";

import {
  createEscapeStack,
  shouldNavigateBackOnEscape,
  resolveSafeEscapeBackTarget,
} from "../src/utils/escapeOverlayStack.js";

const run = () => {
  // 1. Strict LIFO order: Last opened closes first (3 stacked overlays)
  const stack = createEscapeStack();
  const closed = [];

  stack.register({ id: "modal-1", onClose: () => closed.push("modal-1") });
  stack.register({ id: "modal-2", onClose: () => closed.push("modal-2") });
  stack.register({ id: "modal-3", onClose: () => closed.push("modal-3") });

  assert.equal(stack.size(), 3);
  assert.equal(stack.getTopEntry()?.id, "modal-3");

  // First Escape -> closes ONLY modal-3
  assert.deepEqual(stack.handleEscape(), { handled: true, closedId: "modal-3" });
  stack.unregister("modal-3");
  assert.deepEqual(closed, ["modal-3"]);

  // Updating modal-1 callback should NOT jump modal-1 ahead of modal-2
  stack.register({ id: "modal-1", onClose: () => closed.push("modal-1-v2") });
  assert.equal(stack.getTopEntry()?.id, "modal-2");

  // Disabled top entry (e.g. loading confirm modal) stops Escape from falling through to lower dialogs
  stack.register({ id: "modal-2", enabled: false, onClose: () => closed.push("modal-2") });
  assert.equal(stack.handleEscape().handled, true);
  assert.deepEqual(closed, ["modal-3"]);

  // Re-enable modal-2 -> closes modal-2 first, then modal-1-v2
  stack.register({ id: "modal-2", enabled: true, onClose: () => closed.push("modal-2") });
  assert.deepEqual(stack.handleEscape(), { handled: true, closedId: "modal-2" });
  stack.unregister("modal-2");

  assert.deepEqual(stack.handleEscape(), { handled: true, closedId: "modal-1" });
  stack.unregister("modal-1");

  assert.equal(stack.size(), 0);
  assert.deepEqual(stack.handleEscape(), { handled: false });
  assert.deepEqual(closed, ["modal-3", "modal-2", "modal-1-v2"]);

  // 2. Unregistering middle item cleanly keeps remaining LIFO order
  stack.register({ id: "a", onClose: () => closed.push("a") });
  stack.register({ id: "b", onClose: () => closed.push("b") });
  stack.register({ id: "c", onClose: () => closed.push("c") });
  stack.unregister("b");
  assert.equal(stack.getTopEntry()?.id, "c");
  stack.unregister("c");
  assert.equal(stack.getTopEntry()?.id, "a");
  stack.unregister("a");

  // 3. Back-navigation guards when dialogs/overlays exist
  assert.equal(
    shouldNavigateBackOnEscape({
      pathname: "/finance/ledger/ASSET",
      hasRegisteredOverlay: true,
      hasDomOverlay: false,
      defaultPrevented: false,
    }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({
      pathname: "/finance/ledger/ASSET",
      hasRegisteredOverlay: false,
      hasDomOverlay: true,
      defaultPrevented: false,
    }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({
      pathname: "/finance/ledger/ASSET",
      hasRegisteredOverlay: false,
      hasDomOverlay: false,
      defaultPrevented: true,
    }),
    false,
  );

  // Blocked on root / dashboard / auth routes (Option B: business & store dashboards + hub)
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/dashboard" }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/dashboard/business" }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/dashboard/store" }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/branch-operations" }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/login" }),
    false,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/setup-center" }),
    false,
  );

  // Allowed on regular inner/list/detail routes when zero overlays exist
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/finance/ledger/ASSET/groups/grp_1" }),
    true,
  );
  assert.equal(
    shouldNavigateBackOnEscape({ pathname: "/billing" }),
    true,
  );

  // 4. Safe Escape back target resolution (history -1 vs parent route vs none)
  assert.deepEqual(
    resolveSafeEscapeBackTarget({
      pathname: "/finance/ledger/ASSET/groups/grp_1",
      historyIdx: 2,
      previousSafePath: "/finance/ledger/ASSET",
    }),
    { type: "history" },
  );
  assert.deepEqual(
    resolveSafeEscapeBackTarget({
      pathname: "/finance/ledger/ASSET/groups/grp_1/accounts/acc_1",
      historyIdx: 0,
      previousSafePath: null,
    }),
    { type: "path", to: "/finance/ledger/ASSET/groups/grp_1" },
  );
  assert.deepEqual(
    resolveSafeEscapeBackTarget({
      pathname: "/finance/ledger/ASSET",
      historyIdx: 0,
      previousSafePath: null,
    }),
    { type: "path", to: "/finance/ledger" },
  );
  assert.deepEqual(
    resolveSafeEscapeBackTarget({
      pathname: "/roles-permissions/role_1/edit",
      historyIdx: 0,
      previousSafePath: null,
    }),
    { type: "path", to: "/roles-permissions/role_1" },
  );
  assert.deepEqual(
    resolveSafeEscapeBackTarget({
      pathname: "/dashboard",
      historyIdx: 0,
      previousSafePath: null,
    }),
    { type: "none" },
  );

  console.log("testEscapeOverlayStack: ALL ASSERTIONS PASSED");
};

run();
