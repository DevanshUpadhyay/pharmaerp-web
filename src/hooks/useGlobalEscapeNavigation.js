// pharmaerp-web/src/hooks/useGlobalEscapeNavigation.js

import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import {
  attachGlobalEscapeCoordinator,
  isAuthOrBootPath,
  resolveSafeEscapeBackTarget,
  shouldNavigateBackOnEscape,
} from "@/utils/escapeOverlayStack";
import { requestDesktopSidebarCollapse } from "@/utils/tableKeyboardNavigation";

/**
 * Mounts once inside AppLayoutContent (inside Router context) to enforce:
 *  - Escape closes the topmost open dialog/drawer/dropdown (LIFO)
 *  - Escape navigates back one page ONLY when zero dialogs/overlays are open
 */
export function useGlobalEscapeNavigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();

  const trailRef = useRef([]);
  const locationRef = useRef(location.pathname);

  useEffect(() => {
    locationRef.current = location.pathname;
    const currentFull = `${location.pathname}${location.search}`;
    const trail = trailRef.current;

    if (isAuthOrBootPath(location.pathname)) return;

    if (navigationType === "POP") {
      const idx = trail.lastIndexOf(currentFull);
      if (idx >= 0) {
        trailRef.current = trail.slice(0, idx + 1);
      } else {
        trailRef.current = [currentFull];
      }
      return;
    }

    if (navigationType === "REPLACE") {
      if (trail.length > 0) {
        trailRef.current = [...trail.slice(0, -1), currentFull];
      } else {
        trailRef.current = [currentFull];
      }
      return;
    }

    if (trail[trail.length - 1] !== currentFull) {
      trailRef.current = [...trail.slice(-24), currentFull];
    }
  }, [location.pathname, location.search, navigationType]);

  useEffect(() => {
    const cleanup = attachGlobalEscapeCoordinator((event) => {
      const currentPath = locationRef.current;
      if (
        !shouldNavigateBackOnEscape({
          pathname: currentPath,
          hasRegisteredOverlay: false,
          hasDomOverlay: false,
          defaultPrevented: event.defaultPrevented,
        })
      ) {
        return;
      }

      const historyIdx = Number(window.history.state?.idx || 0);
      requestDesktopSidebarCollapse();
      const trail = trailRef.current;
      const previousSafePath =
        trail.length >= 2 ? trail[trail.length - 2] : null;

      const target = resolveSafeEscapeBackTarget({
        pathname: currentPath,
        historyIdx,
        previousSafePath,
      });

      if (target.type === "history") {
        event.preventDefault();
        navigate(-1);
      } else if (target.type === "path" && target.to) {
        event.preventDefault();
        navigate(target.to);
      }
    });

    return cleanup;
  }, [navigate]);
}

export default useGlobalEscapeNavigation;
