import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { UITable } from "./UITable";
import { UITableScrollArea } from "./UITableScrollArea";

/**
 * UIScrollableTableCard
 *
 * Reusable table shell for dialogs and fixed-height panels.
 * Keeps scrolling strictly inside `<UITableScrollArea>` with sticky headers,
 * floating overlay scrollbars superimposed over the table while scrolling
 * (hidden when idle, zero layout offset), and optional pinned header/footer bars.
 *
 * - Set `bounded={true}` (default) inside fixed-height / flex-1 tab containers.
 * - Set `bounded={false}` with a `scrollClassName` (e.g. `"max-h-[280px]"`) when
 *   stacking inside a naturally scrolling card stack.
 */
export const UIScrollableTableCard = forwardRef(
  (
    {
      children,
      header = null,
      footer = null,
      afterTable = null,
      scrollContainerRef,
      tableClassName = "w-full",
      scrollClassName,
      headerClassName,
      footerClassName,
      stickyHeader = true,
      autoHideDelay = 800,
      bounded = true,
      className,
      ...props
    },
    ref
  ) => (
    <div
      ref={ref}
      className={cn(
        "rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative min-h-0",
        bounded && "flex-1",
        className
      )}
      {...props}
    >
      {header && (
        <div
          className={cn(
            "px-4 py-3 border-b border-border bg-surface-alt/50 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0",
            headerClassName
          )}
        >
          {header}
        </div>
      )}

      <UITableScrollArea
        containerRef={scrollContainerRef}
        autoHideDelay={autoHideDelay}
        containerClassName={bounded ? "flex-1 min-h-0" : "flex-none"}
        className={cn(
          bounded ? "flex-1 min-h-0" : "flex-none",
          scrollClassName
        )}
      >
        <UITable
          stickyHeader={stickyHeader}
          containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
          className={tableClassName}
        >
          {children}
        </UITable>
        {afterTable}
      </UITableScrollArea>

      {footer && (
        <div
          className={cn(
            "px-4 py-2.5 border-t border-border bg-surface-alt/40 shrink-0",
            footerClassName
          )}
        >
          {footer}
        </div>
      )}
    </div>
  )
);

UIScrollableTableCard.displayName = "UIScrollableTableCard";
export default UIScrollableTableCard;
