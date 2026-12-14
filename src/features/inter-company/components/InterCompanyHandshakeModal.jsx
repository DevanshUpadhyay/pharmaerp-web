import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Handshake,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  UIBadge,
  UIButton,
  UIModal,
  UIModalBody,
  UIModalDescription,
  UIModalFooter,
  UIModalHeader,
  UIModalTitle,
} from "@/components/ui";
import interCompanyService from "../services/interCompanyService";

export const InterCompanyInlineNotice = ({
  lookupResult,
  isChecking = false,
  onUpdated,
  className = "",
}) => {
  const [busy, setBusy] = useState(false);

  if (isChecking) {
    return (
      <div className={`rounded-xl border border-border bg-surface-alt/60 px-3 py-2 text-[11px] text-text-muted ${className}`}>
        Checking PharmaERP Inter-Company directory...
      </div>
    );
  }

  if (!lookupResult?.found || !lookupResult?.partner) return null;

  const { partner, connectionStatus, connectionId } = lookupResult;

  const handleSend = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await interCompanyService.sendRequest({
        targetCompanyId: partner._id || partner.id,
      });
      onUpdated?.(res?.data?.data || null);
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async () => {
    if (busy || !connectionId) return;
    setBusy(true);
    try {
      const res = await interCompanyService.respondToRequest(connectionId, "ACCEPT");
      onUpdated?.(res?.data?.data || null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`rounded-xl border p-3 text-xs space-y-2 ${
        connectionStatus === "ACCEPTED"
          ? "border-emerald-500/35 bg-emerald-500/8"
          : "border-primary/35 bg-primary/5"
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Building2
            className={`size-4 shrink-0 mt-0.5 ${
              connectionStatus === "ACCEPTED" ? "text-emerald-600" : "text-primary"
            }`}
          />
          <div className="min-w-0">
            <div className="font-bold text-text leading-snug">
              {partner.name} is on PharmaERP Inter-Company
            </div>
            <div className="text-[11px] text-text-muted flex items-center gap-2 flex-wrap mt-0.5">
              {partner.mobile && <span className="font-mono">📱 {partner.mobile}</span>}
              {partner.gstNumber && <span className="font-mono">GST: {partner.gstNumber}</span>}
            </div>
          </div>
        </div>
        {connectionStatus === "ACCEPTED" && (
          <UIBadge variant="soft" color="success">
            Connected
          </UIBadge>
        )}
        {connectionStatus === "PENDING_SENT" && (
          <UIBadge variant="soft" color="warning">
            Request Sent
          </UIBadge>
        )}
        {connectionStatus === "PENDING_RECEIVED" && (
          <UIBadge variant="soft" color="primary">
            Request Received
          </UIBadge>
        )}
      </div>

      {connectionStatus === "NONE" || connectionStatus === "REJECTED" ? (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-text-muted">
            Send a handshake request first to sync inter-company bills &amp; ledgers.
          </span>
          <UIButton
            type="button"
            size="xs"
            variant="primary"
            startIcon={<Send className="size-3" />}
            onClick={handleSend}
            isLoading={busy}
          >
            Send Request
          </UIButton>
        </div>
      ) : connectionStatus === "PENDING_RECEIVED" ? (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-text-muted">
            They already sent you an inter-company request. Accept to connect now.
          </span>
          <UIButton
            type="button"
            size="xs"
            variant="success"
            startIcon={<Handshake className="size-3" />}
            onClick={handleAccept}
            isLoading={busy}
          >
            Accept Handshake
          </UIButton>
        </div>
      ) : connectionStatus === "PENDING_SENT" ? (
        <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
          Waiting for {partner.name} to accept your request before inter-company sync starts.
        </div>
      ) : (
        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
          Handshake accepted — bills, payments, and returns sync automatically.
        </div>
      )}
    </div>
  );
};

export const InterCompanyHandshakeModal = ({
  isOpen,
  onClose,
  lookupResult,
  contextLabel = "this record",
  continueLabel = "Continue Without Connecting",
  pendingContinueLabel = "Save Locally Anyway",
  onContinue,
  onConnectionChange,
}) => {
  const [localStatus, setLocalStatus] = useState(lookupResult?.connectionStatus || "NONE");
  const [localConnectionId, setLocalConnectionId] = useState(lookupResult?.connectionId || null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (isOpen && lookupResult) {
      setLocalStatus(lookupResult.connectionStatus || "NONE");
      setLocalConnectionId(lookupResult.connectionId || null);
      setFeedback(null);
    }
  }, [isOpen, lookupResult]);

  if (!isOpen || !lookupResult?.partner) return null;

  const { partner } = lookupResult;

  const handleSendRequest = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setFeedback(null);
    try {
      const res = await interCompanyService.sendRequest({
        targetCompanyId: partner._id || partner.id,
      });
      const payload = res?.data?.data || {};
      const nextStatus = payload.connectionStatus || "PENDING_SENT";
      setLocalStatus(nextStatus);
      setLocalConnectionId(payload.connectionId || null);
      onConnectionChange?.(payload);

      if (nextStatus === "ACCEPTED") {
        setFeedback(`Handshake completed with ${partner.name}!`);
      } else {
        setFeedback(`Inter-Company request sent to ${partner.name}. They can accept it from their Notifications bell.`);
      }
    } catch (err) {
      setFeedback(err?.response?.data?.message || err?.message || "Failed to send request");
    } finally {
      setIsBusy(false);
    }
  };

  const handleAcceptRequest = async () => {
    if (isBusy || !localConnectionId) return;
    setIsBusy(true);
    setFeedback(null);
    try {
      const res = await interCompanyService.respondToRequest(localConnectionId, "ACCEPT");
      const payload = res?.data?.data || {};
      setLocalStatus("ACCEPTED");
      onConnectionChange?.(payload);
      setFeedback(`Connected with ${partner.name}!`);
    } catch (err) {
      setFeedback(err?.response?.data?.message || err?.message || "Failed to accept request");
    } finally {
      setIsBusy(false);
    }
  };

  const isAccepted = localStatus === "ACCEPTED";
  const isPendingSent = localStatus === "PENDING_SENT";
  const isPendingReceived = localStatus === "PENDING_RECEIVED";

  return (
    <UIModal isOpen={isOpen} onClose={onClose} size="md">
      <UIModalHeader>
        <div className="flex items-center gap-3 pr-8">
          <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center border border-primary/20 shrink-0">
            <Handshake className="size-5" />
          </div>
          <div>
            <UIModalTitle>PharmaERP Inter-Company Party Detected</UIModalTitle>
            <UIModalDescription>
              Before creating {contextLabel}, connect with this company via an Inter-Company handshake.
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface-alt/70 p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-text">{partner.name}</div>
              {partner.legalName && partner.legalName !== partner.name && (
                <div className="text-[11px] text-text-muted">{partner.legalName}</div>
              )}
            </div>
            {isAccepted ? (
              <UIBadge variant="soft" color="success">
                Connected
              </UIBadge>
            ) : isPendingSent ? (
              <UIBadge variant="soft" color="warning">
                Request Sent
              </UIBadge>
            ) : isPendingReceived ? (
              <UIBadge variant="soft" color="primary">
                Incoming Request
              </UIBadge>
            ) : (
              <UIBadge variant="soft" color="neutral">
                Not Connected
              </UIBadge>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-1 text-xs text-text-muted">
            {partner.mobile && (
              <span className="inline-flex items-center gap-1 font-mono text-text">
                <Phone className="size-3 text-primary" /> {partner.mobile}
              </span>
            )}
            {partner.gstNumber && (
              <span className="inline-flex items-center gap-1 font-mono">
                <ShieldCheck className="size-3 text-primary" /> {partner.gstNumber}
              </span>
            )}
            {(partner.city || partner.state) && (
              <span>{[partner.city, partner.state].filter(Boolean).join(", ")}</span>
            )}
          </div>
        </div>

        {isAccepted ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
            <span>
              <strong>Handshake Accepted!</strong> Future Sale Bills, Purchase Bills, Ledger Payments, and Returns will sync automatically with {partner.name}.
            </span>
          </div>
        ) : isPendingSent ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <Clock className="size-4 shrink-0 mt-0.5" />
            <span>
              Your Inter-Company request is pending acceptance by <strong>{partner.name}</strong>. Until they accept in their Notification bell, {contextLabel} will save locally without cross-company sync.
            </span>
          </div>
        ) : isPendingReceived ? (
          <div className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs text-text">
            <Handshake className="size-4 text-primary shrink-0 mt-0.5" />
            <span>
              <strong>{partner.name}</strong> has already sent you an Inter-Company friend request. Click <strong>Accept &amp; Shake Hand</strong> now to link both companies before creating {contextLabel}.
            </span>
          </div>
        ) : (
          <p className="text-xs text-text-muted leading-relaxed">
            This number belongs to <strong>{partner.name}</strong> on PharmaERP. Send them an Inter-Company request first—once they accept the notification, both companies will shake hands and sync invoices, purchase bills, and ledgers automatically.
          </p>
        )}

        {feedback && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs font-medium text-text">
            {feedback}
          </div>
        )}
      </UIModalBody>

      <UIModalFooter className="flex flex-wrap items-center justify-end gap-2">
        <UIButton type="button" variant="ghost" onClick={onClose} disabled={isBusy}>
          Cancel
        </UIButton>

        {!isAccepted && (
          <UIButton
            type="button"
            variant="outline"
            onClick={() => onContinue?.({ connected: false, status: localStatus })}
            disabled={isBusy}
          >
            {isPendingSent ? pendingContinueLabel : continueLabel}
          </UIButton>
        )}

        {!isAccepted && !isPendingSent && !isPendingReceived && (
          <UIButton
            type="button"
            variant="primary"
            startIcon={<Send className="size-3.5" />}
            onClick={handleSendRequest}
            isLoading={isBusy}
          >
            Send Inter-Company Request
          </UIButton>
        )}

        {isPendingReceived && (
          <UIButton
            type="button"
            variant="success"
            startIcon={<Handshake className="size-3.5" />}
            onClick={handleAcceptRequest}
            isLoading={isBusy}
          >
            Accept &amp; Shake Hand
          </UIButton>
        )}

        {isAccepted && (
          <UIButton
            type="button"
            variant="success"
            startIcon={<CheckCircle2 className="size-3.5" />}
            onClick={() => onContinue?.({ connected: true, status: "ACCEPTED" })}
          >
            Continue
          </UIButton>
        )}
      </UIModalFooter>
    </UIModal>
  );
};

export default InterCompanyHandshakeModal;

