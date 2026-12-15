// src/features/dashboard/components/workspace/WorkspaceBranchesCard.jsx

import {
  Store,
  MapPin,
  Phone,
  UserCheck,
  Calendar,
} from "lucide-react";
import {
  UICard,
  UIBadge,
  UIEmptyState,
  UISkeleton,
} from "@/components/ui";

export const WorkspaceBranchesCard = ({ branches = [], isLoading = false }) => {
  return (
    <UICard
      variant="default"
      padding="none"
      className="h-fit rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-border/70 flex items-center justify-between gap-3 bg-surface">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-xl bg-primary-soft text-primary border border-primary/20 flex items-center justify-center shrink-0">
            <Store className="size-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-text tracking-tight flex items-center gap-2 truncate">
              Branch Network
              <UIBadge variant="soft" color="primary" size="xs">
                {branches.length}
              </UIBadge>
            </h3>
            <p className="text-xs text-text-muted mt-0.5 truncate">
              Operating physical dispensaries & warehouses
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5">
        {isLoading ? (
          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-border/70 bg-surface-alt/30 space-y-2">
              <UISkeleton className="h-4 w-40" />
              <UISkeleton className="h-3 w-56" />
            </div>
            <div className="p-4 rounded-xl border border-border/70 bg-surface-alt/30 space-y-2">
              <UISkeleton className="h-4 w-44" />
              <UISkeleton className="h-3 w-50" />
            </div>
          </div>
        ) : branches.length === 0 ? (
          <UIEmptyState
            title="No Branches Configured"
            description="Enter a company to create retail counters or pharmacy store branches."
            icon={<Store className="size-6 text-primary" />}
            className="py-8"
          />
        ) : (
          <div className="space-y-3 max-h-[460px] overflow-y-auto no-scrollbar">
            {branches.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl border border-border/80 bg-surface-alt/40 hover:bg-surface-alt/80 hover:border-border transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                {/* Left: Branch Info */}
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-text truncate">
                      {b.name}
                    </span>
                    <UIBadge variant="outline" color="neutral" size="xs" label={b.code} className="shrink-0" />
                    <UIBadge variant="soft" color="purple" size="xs" label={b.companyName} className="shrink-0" />
                    <UIBadge
                      variant="soft"
                      color={b.status === "ACTIVE" ? "success" : "neutral"}
                      size="xs"
                      label={b.status}
                      className="shrink-0"
                    />
                  </div>

                  {/* Branch metadata */}
                  <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-text-muted">
                    {b.city && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3 text-text-muted/80 shrink-0" />
                        <span>{b.city}{b.state ? `, ${b.state}` : ""}</span>
                      </span>
                    )}
                    {b.manager && (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="size-3 text-text-muted/80 shrink-0" />
                        <span>Manager: <strong className="font-medium text-text">{b.manager}</strong></span>
                      </span>
                    )}
                    {b.phone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="size-3 text-text-muted/80 shrink-0" />
                        <span>{b.phone}</span>
                      </span>
                    )}
                    {b.createdAtFormatted && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3 text-text-muted/80 shrink-0" />
                        <span>Configured: {b.createdAtFormatted}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UICard>
  );
};

export default WorkspaceBranchesCard;