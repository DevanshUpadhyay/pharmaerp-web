import { UISkeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const STAT_COLOR_STYLES = {
  primary: {
    iconWrap: "bg-primary/10 text-primary border-primary/20",
    titleText: "text-text-muted",
    valueText: "text-text",
  },
  info: {
    iconWrap: "bg-info-soft text-info border-info/20",
    titleText: "text-text-muted",
    valueText: "text-text",
  },
  success: {
    iconWrap: "bg-primary-soft text-primary border-primary/20",
    titleText: "text-primary",
    valueText: "text-primary",
  },
  warning: {
    iconWrap: "bg-warning-soft text-warning border-warning/20",
    titleText: "text-warning",
    valueText: "text-text",
  },
  error: {
    iconWrap: "bg-error-soft text-error border-error/20",
    titleText: "text-error",
    valueText: "text-error",
  },
  purple: {
    iconWrap: "bg-primary-soft text-primary border-primary/20",
    titleText: "text-primary",
    valueText: "text-text",
  },
  teal: {
    iconWrap: "bg-primary-soft text-primary border-primary/20",
    titleText: "text-text-muted",
    valueText: "text-text",
  },
};

const PyramidStatCards = ({ cards = [], isLoading = false }) => (
  <div className="shrink-0">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {cards.map((card) => {
        const Icon = card.icon;
        const palette = STAT_COLOR_STYLES[card.color] || STAT_COLOR_STYLES.primary;

        if (isLoading) {
          return (
            <div
              key={card.key || card.title}
              className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs"
            >
              <UISkeleton className="size-9 rounded-lg shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <UISkeleton className="h-3 w-20" />
                <UISkeleton className="h-5 w-24" />
                <UISkeleton className="h-2.5 w-28" />
              </div>
            </div>
          );
        }

        return (
          <div
            key={card.key || card.title}
            onClick={card.onClick}
            className={cn(
              "bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors",
              card.onClick && "cursor-pointer hover:border-primary/40",
            )}
          >
            <div
              className={cn(
                "size-9 rounded-lg flex items-center justify-center shrink-0 border",
                palette.iconWrap,
              )}
            >
              {Icon && <Icon className="size-4.5 stroke-[1.8]" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className={cn("text-[11.5px] font-medium truncate", palette.titleText)}>
                {card.title}
              </div>
              <div
                className={cn(
                  "text-xl sm:text-[22px] font-bold leading-tight font-mono tabular-nums truncate",
                  palette.valueText,
                )}
                title={typeof card.value === "string" || typeof card.value === "number" ? String(card.value) : undefined}
              >
                {card.value}
              </div>
              <div className="text-[10px] text-text-muted truncate mt-0.5">
                {card.subtitle}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export default PyramidStatCards;
