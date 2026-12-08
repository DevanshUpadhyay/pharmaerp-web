import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Building2, Store, Layers, ArrowRight, Eye, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const ContextSwitchLoader = ({
  isOpen,
  type = "company",
  fromName,
  toName,
  title,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const isModeView = type === "mode-view";
  const isModeOp = type === "mode-operation";
  const isWorkspace =
    type === "workspace" || type === "level-workspace" || type === "business";
  const isCompany = type === "company" || type === "level-company";
  const isBranch = type === "branch" || type === "store" || (!isModeView && !isModeOp && !isWorkspace && !isCompany);

  const Icon = isModeView
    ? Eye
    : isModeOp
      ? Zap
      : isWorkspace
        ? Layers
        : isCompany
          ? Building2
          : Store;

  const colorStyles = isModeView || isBranch
    ? {
        spinner: "border-emerald-500/20 border-t-emerald-600 dark:border-t-emerald-400",
        iconBox: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25",
        progressBar: "via-emerald-500/70",
        toText: "text-emerald-600 dark:text-emerald-400",
        badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
        badgeText: "Branch",
      }
    : isModeOp || isWorkspace
      ? {
          spinner: "border-amber-500/25 border-t-amber-600 dark:border-t-amber-400",
          iconBox: "bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/30",
          progressBar: "via-amber-500/75",
          toText: "text-amber-600 dark:text-amber-400",
          badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
          badgeText: "Workspace",
        }
      : {
          spinner: "border-primary/20 border-t-primary",
          iconBox: "bg-primary/10 text-primary border border-primary/25",
          progressBar: "via-primary/70",
          toText: "text-primary",
          badge: "bg-primary/10 text-primary border-primary/20",
          badgeText: "Company",
        };

  const displayTitle =
    title ||
    (isModeView
      ? "Entering View Mode"
      : isModeOp
        ? "Entering Operation Mode"
        : isWorkspace
          ? "Switching to workspace"
          : isCompany
            ? "Switching to company"
            : "Switching to branch");

  const resolvedTargetLabel =
    toName ||
    (isWorkspace
      ? "Workspace"
      : isCompany
        ? "Company"
        : isBranch
          ? "Branch"
          : isModeView
            ? "View Mode"
            : "Operation Mode");

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-auto bg-surface/65 backdrop-blur-sm"
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translateY(10px) scale(0.95)" }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, transform: "translateY(0px) scale(1)" }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translateY(-6px) scale(0.97)" }
            }
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="flex flex-col items-center justify-center p-7 sm:p-8 max-w-sm w-full mx-4 bg-surface rounded-[24px] border border-border shadow-2xl"
          >
            {/* Animated Icon & Spinner */}
            <div className="relative flex items-center justify-center size-16 mb-4">
              <motion.div
                animate={prefersReducedMotion ? undefined : { rotate: 360 }}
                transition={{ duration: 1.4, ease: "linear", repeat: Infinity }}
                className={cn(
                  "absolute inset-0 rounded-full border-2",
                  colorStyles.spinner,
                )}
              />
              <div
                className={cn(
                  "flex items-center justify-center size-10.5 rounded-full shadow-2xs",
                  colorStyles.iconBox,
                )}
              >
                <Icon className="size-5" />
              </div>
            </div>

            <span
              className={cn(
                "mb-2 inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider",
                colorStyles.badge,
              )}
            >
              {colorStyles.badgeText}
            </span>

            {/* Specific Switching Heading & From -> To Path */}
            <div className="text-center space-y-2 w-full">
              <h3 className="text-[17px] font-bold text-text tracking-tight">
                {displayTitle}
              </h3>

              <div className="flex items-center justify-center gap-2 text-[13px] font-medium text-text-muted px-2">
                {fromName && fromName !== resolvedTargetLabel ? (
                  <>
                    <span className="truncate max-w-[125px]" title={fromName}>
                      {fromName}
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 opacity-45" />
                  </>
                ) : null}
                <span
                  className={cn("truncate max-w-[160px] font-bold", colorStyles.toText)}
                  title={resolvedTargetLabel}
                >
                  {resolvedTargetLabel}
                </span>
              </div>
            </div>

            {/* Smooth Progress Shimmer */}
            <div className="w-full h-1 mt-6 bg-surface-hover rounded-full overflow-hidden relative">
              <motion.div
                initial={{ transform: "translateX(-100%)" }}
                animate={
                  prefersReducedMotion
                    ? { transform: "translateX(0%)" }
                    : { transform: "translateX(200%)" }
                }
                transition={{ duration: 1.05, ease: "linear", repeat: Infinity }}
                className={cn(
                  "absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent to-transparent",
                  colorStyles.progressBar,
                )}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default ContextSwitchLoader;
