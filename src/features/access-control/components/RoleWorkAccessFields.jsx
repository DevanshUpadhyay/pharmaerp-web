import {
  Building2,
  Check,
  Lock,
  ShieldAlert,
  Store,
} from "lucide-react";

import { UIBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  WORK_ACCESS_META,
  WORK_ACCESS_PERMISSIONS,
  WORK_LEVEL_RANK,
  WORK_LEVELS,
  expandWorkLevelHierarchy,
  normalizeWorkLevel,
  resolveRoleWorkAccess,
} from "@/utils/workAccess";

const ACCESS_LEVEL_CARDS = [
  {
    value: WORK_LEVELS.BUSINESS,
    label: "Business + Store",
    shortLabel: "Business + Store",
    inheritsLabel: "Business HQ + Store Counter",
    icon: Building2,
    tone: "primary",
    description:
      WORK_ACCESS_META[WORK_ACCESS_PERMISSIONS.BUSINESS_LEVEL]?.description ||
      "Full Head Office access (company/branch settings, accounting, purchases, roles) plus all Store Counter views.",
  },
  {
    value: WORK_LEVELS.STORE,
    label: "Store Only",
    shortLabel: "Store Only",
    inheritsLabel: "Store Counter Only",
    icon: Store,
    tone: "success",
    description:
      WORK_ACCESS_META[WORK_ACCESS_PERMISSIONS.STORE_LEVEL]?.description ||
      "Daily Store Counter access (POS billing, shifts, branch stock, customer counter). Head Office locked.",
  },
];

/**
 * Compact badge for two-level Operating Access Scope ("Business + Store" or "Store Only").
 */
export function RoleWorkAccessBadges({
  role = null,
  workAccess = null,
  workLevel = null,
  compact = false,
  showHierarchy = false,
  className = "",
}) {
  const resolved = workAccess?.highestWorkLevel
    ? {
        highestWorkLevel:
          normalizeWorkLevel(workAccess.highestWorkLevel) || WORK_LEVELS.STORE,
      }
    : workLevel
      ? resolveRoleWorkAccess({
          ...(role || {}),
          workLevel: workLevel ?? role?.workLevel,
        })
      : resolveRoleWorkAccess(role);

  const meta =
    ACCESS_LEVEL_CARDS.find((c) => c.value === resolved.highestWorkLevel) ||
    ACCESS_LEVEL_CARDS[1];
  const LevelIcon = meta.icon || Store;

  return (
    <div className={cn("flex items-center gap-1.5 flex-wrap", className)}>
      <UIBadge
        variant="soft"
        color={meta.tone}
        size={compact ? "xs" : "sm"}
        className="gap-1 font-semibold"
      >
        <LevelIcon className="size-3 shrink-0" />
        <span>{compact ? meta.shortLabel : meta.label}</span>
      </UIBadge>

      {showHierarchy && (
        <span className="text-[11px] font-medium text-text-muted">
          ({meta.inheritsLabel})
        </span>
      )}
    </div>
  );
}

/**
 * Interactive (or read-only via viewOnly) selector for Business + Store vs Store Only access.
 */
export function RoleWorkAccessFields({
  workLevel = WORK_LEVELS.STORE,
  onChangeWorkLevel,
  maxActorWorkLevel = null,
  disabled = false,
  viewOnly = false,
  error = "",
  compact = false,
}) {
  const activeLevel = normalizeWorkLevel(workLevel) || WORK_LEVELS.STORE;
  const accessibleLevels = expandWorkLevelHierarchy(activeLevel);

  const actorMaxRank = maxActorWorkLevel
    ? WORK_LEVEL_RANK[normalizeWorkLevel(maxActorWorkLevel)] || 2
    : 2;

  const handleSelectLevel = (level) => {
    if (disabled || viewOnly || !onChangeWorkLevel) return;
    const rank = WORK_LEVEL_RANK[level] || 1;
    if (rank > actorMaxRank && level !== activeLevel) {
      return;
    }
    onChangeWorkLevel(level);
  };

  const activeLevelMeta =
    ACCESS_LEVEL_CARDS.find((c) => c.value === activeLevel) ||
    ACCESS_LEVEL_CARDS[1];

  return (
    <div className={cn("space-y-4", compact && "space-y-3")}>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold text-text uppercase tracking-wider">
              Operating Access Scope
            </h3>
            <p className="text-[11.5px] text-text-muted">
              Choose whether this role can access Business Head Office + Store Counters, or is restricted to the Store Counter.
            </p>
          </div>
          <UIBadge variant="soft" color="primary" size="xs">
            Business → Store Hierarchy
          </UIBadge>
        </div>

        <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", compact && "gap-2.5")}>
          {ACCESS_LEVEL_CARDS.map((card) => {
            const rank = WORK_LEVEL_RANK[card.value] || 1;
            const selected = activeLevel === card.value;
            const inheritedOnly = !selected && accessibleLevels.includes(card.value);
            const restrictedByActor = Boolean(!viewOnly && rank > actorMaxRank);
            const isCardDisabled = disabled || viewOnly || (restrictedByActor && !selected);
            const Icon = card.icon;

            return (
              <div
                key={card.value}
                role={!viewOnly ? "button" : undefined}
                tabIndex={!isCardDisabled ? 0 : undefined}
                onClick={() => !isCardDisabled && handleSelectLevel(card.value)}
                onKeyDown={(e) => {
                  if (!isCardDisabled && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    handleSelectLevel(card.value);
                  }
                }}
                className={cn(
                  "rounded-xl border p-3.5 transition-all text-left flex flex-col justify-between gap-2",
                  compact && "p-3",
                  selected
                    ? "border-primary bg-primary/5 shadow-2xs"
                    : inheritedOnly
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : "border-border/70 bg-surface-alt/30",
                  !viewOnly && !isCardDisabled && "cursor-pointer hover:border-primary/50",
                  isCardDisabled && !viewOnly && "opacity-55 cursor-not-allowed",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={cn(
                        "size-7 rounded-lg border flex items-center justify-center shrink-0",
                        selected
                          ? "bg-primary text-white border-primary"
                          : inheritedOnly
                            ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                            : "bg-surface text-text-muted border-border/60",
                      )}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-text block truncate">
                        {card.label}
                      </span>
                      <span className="text-[10.5px] font-medium text-text-muted block">
                        {card.inheritsLabel}
                      </span>
                    </div>
                  </div>

                  {selected ? (
                    <span className="size-4 rounded-full bg-primary text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  ) : restrictedByActor ? (
                    <Lock className="size-3.5 text-text-muted shrink-0 mt-0.5" />
                  ) : (
                    <span
                      className={cn(
                        "size-4 rounded-full border shrink-0 mt-0.5",
                        inheritedOnly ? "border-emerald-500/60 bg-emerald-500/15" : "border-border",
                      )}
                    />
                  )}
                </div>

                <p className="text-[11px] text-text-muted leading-snug">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Effective Access Strip */}
      <div className="rounded-xl border border-border/60 bg-surface-alt/40 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-text">Effective Access:</span>
          {[WORK_LEVELS.BUSINESS, WORK_LEVELS.STORE].map((lvl) => {
            const label = lvl === WORK_LEVELS.BUSINESS ? "Business HQ" : "Store Counter";
            const allowed = accessibleLevels.includes(lvl);
            return allowed ? (
              <span
                key={lvl}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold"
              >
                <Check className="size-2.5 stroke-[3]" />
                <span>{label}</span>
              </span>
            ) : (
              <span
                key={lvl}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted text-[11px]"
              >
                <Lock className="size-2.5" />
                <span>{label} Locked</span>
              </span>
            );
          })}
        </div>

        <span className="text-[11px] text-text-muted font-medium">
          {activeLevelMeta.inheritsLabel}
        </span>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <ShieldAlert className="size-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export default RoleWorkAccessFields;
