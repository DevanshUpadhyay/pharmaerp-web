import { useState, useEffect, useRef, useCallback } from "react";

/**
 * Manages a collapsed-sidebar portal tooltip and guarantees it clears cleanly
 * whenever the sidebar expands, scrolls, receives a pointer press, or loses focus.
 */
export const useCollapsedTooltip = (collapsed) => {
  const [tooltipPos, setTooltipPos] = useState(null);
  const triggerRef = useRef(null);

  if (!collapsed && tooltipPos !== null) {
    setTooltipPos(null);
  }

  useEffect(() => {
    if (!collapsed || !tooltipPos) return;
    const hide = () => setTooltipPos(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, [collapsed, tooltipPos]);

  const showTooltip = useCallback(() => {
    if (!collapsed || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setTooltipPos({
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  }, [collapsed]);

  const hideTooltip = useCallback(() => {
    setTooltipPos(null);
  }, []);

  return {
    triggerRef,
    tooltipPos: collapsed ? tooltipPos : null,
    showTooltip,
    hideTooltip,
  };
};

export default useCollapsedTooltip;
