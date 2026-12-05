// src/layouts/app/components/header/HeaderAppMenu.jsx
// Quick 2-Level Launcher Menu (Business HQ <-> Store Counter + High-Frequency Tasks)

import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  Building2,
  Store,
  ShoppingCart,
  Receipt,
  Truck,
  Landmark,
  BarChart3,
  Users,
} from "lucide-react";
import { ROUTES } from "@/constants";
import { useNavigationPipeline } from "@/contexts/NavigationPipelineContext";
import usePermission from "@/hooks/usePermission";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";

export const HeaderAppMenu = ({ className = "" }) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  const {
    isBusinessLevel,
    isStoreLevel,
    canAscendToBusiness,
    canEnterStore,
    switchToBusiness,
    switchToStore,
  } = useNavigationPipeline();
  const { can, canAny } = usePermission();

  useEscapeOverlay({
    id: "header-app-menu",
    isOpen: open,
    onClose: () => setOpen(false),
  });

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleNav = (path) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <div ref={menuRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex size-8.5 items-center justify-center rounded-xl border border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text transition-colors cursor-pointer"
        title="Quick App Switcher"
        aria-label="Quick App Switcher"
      >
        <LayoutGrid className="size-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl border border-border bg-surface p-3 shadow-xl z-[120] space-y-3">
          {/* Active Scope Header */}
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Workspace Navigation
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isStoreLevel
                  ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                  : "bg-primary/12 text-primary"
              }`}
            >
              {isStoreLevel ? "Store Counter" : "Business HQ"}
            </span>
          </div>

          {/* 2 Level Switch Cards */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canAscendToBusiness}
              onClick={() => {
                setOpen(false);
                if (isBusinessLevel) {
                  navigate(ROUTES.BUSINESS_DASHBOARD);
                } else {
                  switchToBusiness();
                }
              }}
              className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-all ${
                isBusinessLevel
                  ? "border-primary/40 bg-primary/10 text-primary cursor-pointer"
                  : canAscendToBusiness
                    ? "border-border hover:border-primary/40 text-text cursor-pointer"
                    : "border-border/50 text-text-muted/40 cursor-not-allowed"
              }`}
            >
              <Building2 className="size-4" />
              <span className="text-xs font-bold">Business HQ</span>
              <span className="text-[10px] opacity-75">Admin & Accounts</span>
            </button>

            <button
              type="button"
              disabled={!canEnterStore}
              onClick={() => {
                setOpen(false);
                if (isStoreLevel) {
                  navigate(ROUTES.STORE_DASHBOARD);
                } else {
                  switchToStore();
                }
              }}
              className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-all ${
                isStoreLevel
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                  : canEnterStore
                    ? "border-border hover:border-emerald-500/40 text-text cursor-pointer"
                    : "border-border/50 text-text-muted/40 cursor-not-allowed"
              }`}
            >
              <Store className="size-4" />
              <span className="text-xs font-bold">Store Counter</span>
              <span className="text-[10px] opacity-75">POS & Daily Ops</span>
            </button>
          </div>

          {/* Direct Shortcuts for Current Level */}
          <div className="space-y-1">
            {isStoreLevel ? (
              <>
                {canAny(["pos:create", "sale:create"]) && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.SALES)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <ShoppingCart className="size-4 text-emerald-600" />
                    <span>POS Billing Counter</span>
                  </button>
                )}
                {canAny(["bill:view", "sale:view"]) && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.BILLING)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <Receipt className="size-4 text-blue-600" />
                    <span>Sale Invoices</span>
                  </button>
                )}
                {can("purchase:view") && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.PURCHASES)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <Truck className="size-4 text-amber-600" />
                    <span>Purchase Inward</span>
                  </button>
                )}
              </>
            ) : (
              <>
                {can("purchase:view") && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.PURCHASES)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <Truck className="size-4 text-blue-600" />
                    <span>Purchases & Distributors</span>
                  </button>
                )}
                {canAny(["ledger:view", "account:view"]) && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.FINANCE)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <Landmark className="size-4 text-amber-600" />
                    <span>Accounting & Treasury</span>
                  </button>
                )}
                {can("workspace-member:view") && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.WORKSPACE_MEMBERS)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <Users className="size-4 text-purple-600" />
                    <span>Staff & Team Access</span>
                  </button>
                )}
                {can("report:view") && (
                  <button
                    type="button"
                    onClick={() => handleNav(ROUTES.REPORTS)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-text hover:bg-surface-hover cursor-pointer"
                  >
                    <BarChart3 className="size-4 text-emerald-600" />
                    <span>GST & Business Reports</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default HeaderAppMenu;
