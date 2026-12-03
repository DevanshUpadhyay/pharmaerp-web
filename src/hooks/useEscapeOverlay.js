// pharmaerp-web/src/hooks/useEscapeOverlay.js

import { useEffect, useId, useRef } from "react";
import { globalEscapeStack } from "@/utils/escapeOverlayStack";

/**
 * Registers an open modal, drawer, confirm dialog, or popover in the shared
 * LIFO Escape stack so pressing Escape closes only the topmost active overlay.
 */
export function useEscapeOverlay({ isOpen = false, onClose, enabled = true } = {}) {
  const id = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      globalEscapeStack.unregister(id);
      return;
    }

    globalEscapeStack.register({
      id,
      enabled,
      onClose: () => onCloseRef.current?.(),
    });

    return () => {
      globalEscapeStack.unregister(id);
    };
  }, [id, isOpen, enabled]);
}

export default useEscapeOverlay;
