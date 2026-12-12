// src/layouts/app/components/header/HeaderNotifications.jsx

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  ChevronRight,
  CheckCheck,
  Handshake,
  Check,
  X,
  Building2,
  Clock,
} from "lucide-react";

import { ROUTES } from "@/constants";
import { UIIconButton, UIBadge, UIButton } from "@/components/ui";
import interCompanyService from "@/features/inter-company/services/interCompanyService";

const HeaderNotifications = ({ className = "" }) => {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [acceptedConnections, setAcceptedConnections] = useState([]);
  const [actingId, setActingId] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  const containerRef = useRef(null);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await interCompanyService.getRequests();
      const data = res?.data?.data || {};
      setIncomingRequests(Array.isArray(data.incoming) ? data.incoming : []);
      setOutgoingRequests(Array.isArray(data.outgoing) ? data.outgoing : []);
      setAcceptedConnections(Array.isArray(data.accepted) ? data.accepted : []);
    } catch {
      // silent if company context isn't active yet
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 30000);
    const onFocus = () => fetchRequests();
    const onUpdated = () => fetchRequests();

    window.addEventListener("focus", onFocus);
    window.addEventListener("intercompany:updated", onUpdated);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("intercompany:updated", onUpdated);
    };
  }, [fetchRequests]);

  useEffect(() => {
    if (notificationsOpen) {
      fetchRequests();
    }
  }, [notificationsOpen, fetchRequests]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleRespond = async (requestId, action, partnerName) => {
    if (actingId) return;
    setActingId(requestId);
    try {
      await interCompanyService.respondToRequest(requestId, action);
      setActionToast(
        action === "ACCEPT"
          ? `🤝 Connected with ${partnerName || "partner"}!`
          : `Declined request from ${partnerName || "partner"}.`
      );
      setTimeout(() => setActionToast(null), 3000);
      await fetchRequests();
    } catch (err) {
      setActionToast(err?.response?.data?.message || "Failed to respond");
      setTimeout(() => setActionToast(null), 3000);
    } finally {
      setActingId(null);
    }
  };

  const unreadCount = useMemo(() => incomingRequests.length, [incomingRequests]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Notification Bell Button */}
      <div className="relative">
        <UIIconButton
          type="button"
          onClick={() => setNotificationsOpen((prev) => !prev)}
          aria-label="Notifications"
          aria-expanded={notificationsOpen}
          variant={notificationsOpen ? "secondary" : "ghost"}
          size="sm"
          className="rounded-full"
        >
          <Bell className="size-[18px]" />
        </UIIconButton>

        {unreadCount > 0 && (
          <span className="pointer-events-none absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-surface">
            {unreadCount}
          </span>
        )}
      </div>

      {/* Notifications Floating Popover */}
      <AnimatePresence>
        {notificationsOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="absolute right-0 top-[46px] z-50 w-[340px] overflow-hidden rounded-[14px] border border-border bg-surface p-2 shadow-[var(--app-shadow-xl)]"
          >
            <div className="flex items-center justify-between border-b border-border/60 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <Handshake className="size-3.5 text-primary" />
                <span className="text-xs font-bold text-text">Inter-Company Requests</span>
                {unreadCount > 0 && (
                  <UIBadge variant="destructive" size="xs">
                    {unreadCount}
                  </UIBadge>
                )}
              </div>

              <button
                type="button"
                onClick={fetchRequests}
                className="flex items-center gap-1 cursor-pointer text-[11px] font-semibold text-primary hover:underline"
              >
                <CheckCheck className="size-3" />
                <span>Refresh</span>
              </button>
            </div>

            {actionToast && (
              <div className="mx-1.5 mt-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-semibold text-primary">
                {actionToast}
              </div>
            )}

            <div className="max-h-[300px] overflow-y-auto space-y-1.5 py-2 px-1">
              {incomingRequests.length === 0 &&
              outgoingRequests.length === 0 &&
              acceptedConnections.length === 0 ? (
                <div className="py-6 text-center text-xs text-text-muted">
                  No inter-company requests yet.
                </div>
              ) : (
                <>
                  {incomingRequests.map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-primary/25 bg-primary-soft/25 p-2.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-text truncate">
                              {req.partner?.name || "Partner Company"}
                            </div>
                            <div className="text-[11px] text-text-muted font-mono truncate">
                              {req.partner?.mobile || req.partner?.gstNumber || "Inter-Company Request"}
                            </div>
                          </div>
                        </div>
                        <UIBadge variant="soft" color="warning" size="xs">
                          New Request
                        </UIBadge>
                      </div>

                      <div className="flex items-center justify-end gap-1.5">
                        <UIButton
                          type="button"
                          size="xs"
                          variant="outline"
                          startIcon={<X className="size-3 text-error" />}
                          onClick={() => handleRespond(req._id, "REJECT", req.partner?.name)}
                          disabled={actingId === req._id}
                          className="border-error/40 text-error hover:bg-error-soft"
                        >
                          Decline
                        </UIButton>
                        <UIButton
                          type="button"
                          size="xs"
                          variant="success"
                          startIcon={<Check className="size-3" />}
                          onClick={() => handleRespond(req._id, "ACCEPT", req.partner?.name)}
                          isLoading={actingId === req._id}
                        >
                          Accept
                        </UIButton>
                      </div>
                    </div>
                  ))}

                  {outgoingRequests.map((req) => (
                    <div
                      key={req._id}
                      className="rounded-xl border border-border bg-surface-alt/50 p-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-text truncate">
                          {req.partner?.name || "Partner Company"}
                        </div>
                        <div className="text-[10.5px] text-text-muted flex items-center gap-1">
                          <Clock className="size-3 text-amber-500" />
                          <span>Sent · Waiting for acceptance</span>
                        </div>
                      </div>
                      <UIBadge variant="soft" color="neutral" size="xs">
                        Pending
                      </UIBadge>
                    </div>
                  ))}

                  {acceptedConnections.slice(0, 3).map((conn) => (
                    <div
                      key={conn._id}
                      className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-text truncate">
                          {conn.partner?.name || "Connected Partner"}
                        </div>
                        <div className="text-[10.5px] text-emerald-700 dark:text-emerald-400">
                          Connected · Handshake active
                        </div>
                      </div>
                      <UIBadge variant="soft" color="success" size="xs">
                        Active
                      </UIBadge>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="mt-1 border-t border-border/60 pt-1.5">
              <Link
                to={ROUTES.SETTINGS}
                onClick={() => setNotificationsOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-[6px] py-1 text-[11.5px] font-medium text-text-muted transition hover:bg-surface-hover hover:text-text"
              >
                <span>Notification Preferences</span>
                <ChevronRight className="size-3" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HeaderNotifications;
