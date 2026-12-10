// src/pages/NotFoundPage.jsx
//
// Full-screen, edge-to-edge minimalistic 404 recovery page with balanced padding
// and clean active-theme typography.

import { useNavigate, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Compass, LayoutDashboard } from "lucide-react";

import { ROUTES } from "@/constants";
import useAuth from "@/features/auth/hooks/useAuth";
import useBranch from "@/features/branch/hooks/useBranch";
import useCompany from "@/features/company/hooks/useCompany";

export const NotFoundPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { currentCompany } = useCompany();
  const { currentBranch } = useBranch();
  const prefersReducedMotion = useReducedMotion();

  const homePath = isAuthenticated
    ? ROUTES.DASHBOARD || "/dashboard"
    : ROUTES.LOGIN || "/login";

  const primaryLabel = isAuthenticated ? "Go to Dashboard" : "Back to Sign In";
  const contextLabel = isAuthenticated
    ? currentBranch?.name || currentCompany?.name || "Workspace Active"
    : "PharmaERP";

  const handleGoBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate(homePath, { replace: true });
    }
  };

  return (
    <main className="relative min-h-[100dvh] w-full flex flex-col justify-between overflow-hidden bg-bg text-text font-sans px-6 py-6 sm:px-12 sm:py-10 lg:px-20 lg:py-12 xl:px-28 select-none">
      {/* Subtle Full-Screen Architectural Dot Grid & Soft Theme Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in srgb, var(--app-color-text) 9%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 85% 75% at 62% 48%, black 30%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 62% 48%, black 30%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-[10%] size-[420px] rounded-full bg-primary/[0.06] blur-3xl"
      />

      {/* Top Full-Width Header Strip */}
      <header className="relative z-10 w-full flex items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-border/70">
        <button
          type="button"
          onClick={() => navigate(homePath, { replace: true })}
          className="inline-flex items-center gap-2.5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
        >
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs">
            <img
              src="/erp-mini-logo.png"
              alt="PharmaERP"
              className="size-5 object-contain"
            />
          </span>
          <span className="text-base font-bold tracking-tight text-text">
            Pharma<span className="text-primary">ERP</span>
          </span>
        </button>

        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-mono text-text-muted shadow-2xs">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          Error 404
        </span>
      </header>

      {/* Full-Width Balanced Hero Content */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        aria-labelledby="not-found-heading"
        className="relative z-10 w-full my-auto py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-14"
      >
        {/* Left Editorial Recovery Block */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft border border-primary/20 px-3 py-1 text-xs font-semibold text-primary">
            <Compass className="size-3.5" />
            <span>Page Not Found</span>
          </div>

          <div className="space-y-3">
            <h1
              id="not-found-heading"
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-text leading-[1.12]"
            >
              We couldn&apos;t find this page.
            </h1>
            <p className="text-sm sm:text-base text-text-muted leading-relaxed max-w-xl">
              The route you tried to open doesn&apos;t exist, may have been relocated, or the URL is incomplete.
            </p>
          </div>

          {/* Clean Requested Path Indicator */}
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-mono text-text-muted shadow-2xs max-w-full">
            <span className="text-text-disabled uppercase tracking-wider text-[10px]">
              Path
            </span>
            <span className="text-text font-medium truncate max-w-[240px] sm:max-w-md">
              {location.pathname}
            </span>
          </div>

          {/* Redirect Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate(homePath, { replace: true })}
              className="inline-flex items-center justify-center gap-2.5 h-11 px-6 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-sm font-semibold shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]"
            >
              <LayoutDashboard className="size-4" />
              <span>{primaryLabel}</span>
              <ArrowRight className="size-4 opacity-80" />
            </button>

            <button
              type="button"
              onClick={handleGoBack}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-border bg-surface hover:bg-surface-hover hover:border-border-strong text-text text-sm font-medium shadow-2xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 active:scale-[0.98]"
            >
              <ArrowLeft className="size-4 text-text-muted" />
              <span>Go Back</span>
            </button>
          </div>
        </div>

        {/* Right Architectural 404 Visual */}
        <div
          aria-hidden="true"
          className="hidden sm:flex lg:col-span-5 items-center justify-start lg:justify-end"
        >
          <div className="relative flex w-full max-w-[360px] lg:max-w-[400px] aspect-[5/4] items-center justify-center">
            {/* Subtle Structural Axis Hairlines */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-border to-transparent" />
            <div className="size-56 lg:size-64 rounded-full border border-border/60" />

            {/* Crisp Oversized 404 Numeral & Compass Accent */}
            <div className="relative flex flex-col items-center">
              <span className="font-mono text-[104px] lg:text-[128px] font-bold leading-none tracking-[-0.06em] text-text tabular-nums">
                404
              </span>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-surface border border-border px-3 py-1 shadow-xs">
                <Compass className="size-3.5 text-primary" />
                <span className="text-[11px] font-mono font-medium uppercase tracking-widest text-text-muted">
                  Route Missing
                </span>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Bottom Full-Width Footer Strip */}
      <footer className="relative z-10 w-full flex flex-wrap items-center justify-between gap-4 pt-5 sm:pt-6 border-t border-border/70 text-xs text-text-muted">
        <span>{contextLabel}</span>
        <span className="font-mono">HTTP 404 · Not Found</span>
      </footer>
    </main>
  );
};

export default NotFoundPage;
