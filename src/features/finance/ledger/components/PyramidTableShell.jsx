import { UITable, UITableScrollArea, UIInfiniteScroll } from "@/components/ui";

const PyramidTableShell = ({
  children,
  scrollContainerRef,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  total = 0,
  loadedCount = 0,
  entityLabel = "records",
  tableClassName = "w-full",
  endMessage,
}) => (
  <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col relative">
    <UITableScrollArea
      containerRef={scrollContainerRef}
      className="divide-y divide-border/60"
    >
      <UITable
        stickyHeader
        containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
        className={tableClassName}
      >
        {children}
      </UITable>

      {!isLoading && (
        <UIInfiniteScroll
          onLoadMore={onLoadMore}
          hasMore={hasMore}
          isLoading={isLoadingMore}
          rootRef={scrollContainerRef}
          rootMargin="160px"
          endMessage={
            endMessage !== undefined ? (
              endMessage
            ) : loadedCount > 0 ? (
              <span className="font-mono text-[11px] text-text-muted select-none">
                ✓ Showing {loadedCount} of {total || loadedCount} {entityLabel}
              </span>
            ) : null
          }
        />
      )}
    </UITableScrollArea>
  </div>
);

export default PyramidTableShell;
