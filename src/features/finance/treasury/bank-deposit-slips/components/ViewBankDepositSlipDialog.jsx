import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Landmark,
  CheckCircle2,
  XCircle,
  Printer,
  Copy,
  Check,
  AlertTriangle,
  Banknote,
  Building2,
  FileText,
  HandCoins,
  BookOpen,
  ExternalLink,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
  UIAlert,
  UIInput,
  UITabs,
  UIKeyValueList,
  UISkeleton,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import {
  formatCurrency,
  formatISTDate,
  formatISTDateTime,
  formatISTTransactionTime,
  getTodayISTString,
} from "@/utils";
import bankDepositSlipService from "../services/bankDepositSlipService";
import WithdrawFromSlipModal from "./WithdrawFromSlipModal";

const formatActor = (userObj, fallback = "Staff") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const ViewBankDepositSlipContent = ({
  onClose,
  slip,
  slipId,
  onConfirmDeposit,
  onCancelSlip,
  onSuccess,
}) => {
  const navigate = useNavigate();
  const resolvedId = slipId || slip?._id || slip?.id || "";

  const [fetchedState, setFetchedState] = useState({ id: null, data: null });
  const [activeTab, setActiveTab] = useState("overview");
  const [copiedKey, setCopiedKey] = useState("");

  const [isConfirming, setIsConfirming] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [bankReferenceNumber, setBankReferenceNumber] = useState("");
  const [depositConfirmedDate, setDepositConfirmedDate] = useState(() => getTodayISTString());
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    bankDepositSlipService
      .getBankDepositSlipById(resolvedId)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data || res?.data || null;
        if (data) setFetchedState({ id: resolvedId, data });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const doc = useMemo(() => {
    if (fetchedState.id === resolvedId && fetchedState.data) {
      return fetchedState.data;
    }
    return slip || {};
  }, [fetchedState, resolvedId, slip]);

  const isLoading = Boolean(resolvedId && fetchedState.id !== resolvedId && !slip);
  const statusStr = String(doc.status || "PREPARED").toUpperCase();
  const isPrepared = statusStr === "PREPARED" || statusStr === "PENDING";
  const isDeposited = statusStr === "DEPOSITED";
  const isCancelled = statusStr === "CANCELLED";

  const statusMeta = isDeposited
    ? { label: "Deposited", color: "success" }
    : isCancelled
      ? { label: "Cancelled", color: "error" }
      : { label: "Prepared (In Transit)", color: "warning" };

  const bankAccount = doc.toBankAccountId || doc.bankAccount || {};
  const bankName =
    bankAccount.bankMasterId?.name ||
    bankAccount.bank ||
    bankAccount.accountName ||
    "Corporate Bank";
  const branchObj = doc.branchId && typeof doc.branchId === "object" ? doc.branchId : null;
  const companyObj = doc.companyId && typeof doc.companyId === "object" ? doc.companyId : null;
  const bdayObj =
    doc.businessDayId && typeof doc.businessDayId === "object" ? doc.businessDayId : null;
  const prepJv =
    doc.preparationJournalVoucherId && typeof doc.preparationJournalVoucherId === "object"
      ? doc.preparationJournalVoucherId
      : null;
  const depJv =
    doc.depositJournalVoucherId && typeof doc.depositJournalVoucherId === "object"
      ? doc.depositJournalVoucherId
      : null;

  const denominations = Array.isArray(doc.denominations) ? doc.denominations : [];
  const withdrawals = Array.isArray(doc.withdrawals) ? doc.withdrawals : [];
  const totalNotes = denominations.reduce((s, d) => s + Number(d.quantity || 0), 0);
  const totalWithdrawn = withdrawals.reduce((s, w) => s + Number(w.amount || 0), 0);
  const originalAmount = Number(doc.amount || 0);
  const remainingAmount = Math.max(0, Math.round((originalAmount - totalWithdrawn) * 100) / 100);

  const timeText = formatISTTransactionTime(doc.createdAt, doc.slipDate);
  const resolvedBankRef = doc.bankReferenceNumber || doc.bankAcknowledgmentRef || "";
  const resolvedConfirmedDate = doc.depositConfirmedDate || doc.actualDepositDate || doc.depositedAt;

  const handleCopy = (key, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const refreshDoc = async () => {
    if (!resolvedId) return;
    try {
      const res = await bankDepositSlipService.getBankDepositSlipById(resolvedId);
      const data = res?.data?.data || res?.data || null;
      if (data) setFetchedState({ id: resolvedId, data });
    } catch {
      // ignore refresh error
    }
  };

  const submitConfirm = async () => {
    setActionError("");
    setIsSubmitting(true);
    try {
      await onConfirmDeposit?.(doc._id || resolvedId, {
        bankReferenceNumber: bankReferenceNumber.trim() || undefined,
        depositConfirmedDate: depositConfirmedDate || undefined,
      });
      setIsConfirming(false);
      await refreshDoc();
      onSuccess?.();
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || "Failed to confirm bank deposit.";
      setActionError(msg);
      uiToast.error("Confirmation Failed", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitCancel = async () => {
    setActionError("");
    if (!cancelReason.trim()) {
      const msg = "Please provide a cancellation reason.";
      setActionError(msg);
      uiToast.warning("Reason Required", msg);
      return;
    }
    setIsSubmitting(true);
    try {
      await onCancelSlip?.(doc._id || resolvedId, {
        reason: cancelReason.trim(),
      });
      setIsCancelling(false);
      await refreshDoc();
      onSuccess?.();
    } catch (err) {
      const msg =
        typeof err === "string" ? err : err?.message || "Failed to cancel bank deposit slip.";
      setActionError(msg);
      uiToast.error("Cancellation Failed", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Bank Deposit Slip</UIModalTitle>
          {doc.slipNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {doc.slipNumber}
            </span>
          )}
          <UIBadge size="xs" color={statusMeta.color} variant="dot">
            {statusMeta.label}
          </UIBadge>
          <UIBadge size="xs" color="info" variant="soft">
            Frozen Vault → Bank
          </UIBadge>
        </div>
        <UIModalDescription>
          {`${bankName}${bankAccount.accountName ? ` (${bankAccount.accountName})` : ""} · ${formatISTDate(
            doc.slipDate
          )}${timeText ? ` ${timeText}` : ""} · ${branchObj?.name || "Main Branch"}${
            companyObj?.name ? ` · ${companyObj.name}` : ""
          }`}
        </UIModalDescription>
      </UIModalHeader>

      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:grid-cols-12">
        {/* Left Locked Summary Column */}
        <aside className="lg:col-span-4 xl:col-span-3 max-h-[30vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-border bg-surface-alt/30 p-4 sm:p-5 overflow-y-auto auto-hide-scrollbar min-h-0 space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              <UISkeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-2 gap-2.5">
                <UISkeleton className="h-16 rounded-xl" />
                <UISkeleton className="h-16 rounded-xl" />
              </div>
              <UISkeleton className="h-24 rounded-xl" />
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-surface p-4 space-y-3 shadow-2xs">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-contrast shadow-2xs">
                    <Landmark className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug">{bankName}</div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10.5px] font-semibold text-text-muted px-1.5 py-0.5 rounded border border-border bg-surface-alt shrink-0">
                        {doc.slipNumber || "BDS"}
                      </span>
                      <UIBadge variant="dot" size="xs" color={statusMeta.color}>
                        {statusMeta.label}
                      </UIBadge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Account #
                    </div>
                    <div className="font-mono font-semibold text-text truncate mt-0.5">
                      {bankAccount.accountNumber || "—"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Branch
                    </div>
                    <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
                      <Building2 className="size-3 shrink-0 text-text-muted" />
                      <span className="truncate">{branchObj?.name || "Main Branch"}</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Bag / Envelope
                    </div>
                    <div className="font-mono font-medium text-text truncate mt-0.5">
                      {doc.depositBagReference || "Direct"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Bank Branch
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">
                      {doc.bankBranchName || bankAccount.branchName || "—"}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-text-muted">
                      {totalWithdrawn > 0 ? "Remaining Slip Value" : "Total Bagged Cash"}
                    </span>
                    <span className="text-base font-bold font-mono tabular-nums text-primary shrink-0">
                      {formatCurrency(totalWithdrawn > 0 ? remainingAmount : originalAmount)}
                    </span>
                  </div>
                  {totalWithdrawn > 0 && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-text-muted">
                      <span>Bagged {formatCurrency(originalAmount)}</span>
                      <span className="text-warning font-mono font-semibold">
                        -{formatCurrency(totalWithdrawn)} Withdrawn
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Notes Bagged</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-text">
                    {totalNotes} pcs
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Withdrawals</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-warning">
                    {withdrawals.length}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                  Quick Copy & Accounting
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {doc.slipNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopy("slip", doc.slipNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "slip" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{doc.slipNumber}</strong>
                    </button>
                  )}
                  {resolvedBankRef && (
                    <button
                      type="button"
                      onClick={() => handleCopy("ref", resolvedBankRef)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                    >
                      {copiedKey === "ref" ? (
                        <Check className="size-3 text-success" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <strong className="font-mono text-text">{resolvedBankRef}</strong>
                    </button>
                  )}
                </div>

                {prepJv?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ExternalLink className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${prepJv._id}`);
                    }}
                  >
                    Step 1 JV: {prepJv.voucherNumber}
                  </UIButton>
                )}
                {depJv?._id && (
                  <UIButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    fullWidth
                    startIcon={<BookOpen className="size-3.5" />}
                    endIcon={<ExternalLink className="size-3.5" />}
                    onClick={() => {
                      onClose?.();
                      navigate(`/finance/journal-vouchers/${depJv._id}`);
                    }}
                  >
                    Step 2 JV: {depJv.voucherNumber}
                  </UIButton>
                )}
              </div>
            </>
          )}
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {actionError && (
            <div className="shrink-0">
              <UIAlert
                intent="danger"
                title="Action Error"
                description={actionError}
                onClose={() => setActionError("")}
              />
            </div>
          )}

          {isCancelled && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <XCircle className="size-4 shrink-0" />
                <span>
                  <strong>Cancelled:</strong> {doc.cancellationReason || "Returned to frozen reserve"}
                </span>
              </div>
              {doc.cancelledAt && (
                <span className="font-mono text-[11px]">{formatISTDateTime(doc.cancelledAt)}</span>
              )}
            </div>
          )}

          {isConfirming && (
            <div className="shrink-0 rounded-xl border border-primary/30 bg-primary-soft/50 p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <CheckCircle2 className="size-4" />
                <span>Confirm Bank Deposit Receipt ({formatCurrency(remainingAmount)})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <UIInput
                  label="Bank Reference / UTR # (Optional)"
                  size="sm"
                  value={bankReferenceNumber}
                  onChange={(e) => setBankReferenceNumber(e.target.value)}
                  placeholder="e.g. ACK-994821 or Bank Stamp Ref"
                />
                <UIInput
                  label="Actual Deposit Date (IST)"
                  type="date"
                  size="sm"
                  value={depositConfirmedDate}
                  onChange={(e) => setDepositConfirmedDate(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <UIButton
                  variant="outline"
                  size="xs"
                  onClick={() => setIsConfirming(false)}
                  disabled={isSubmitting}
                >
                  Back
                </UIButton>
                <UIButton
                  variant="primary"
                  size="xs"
                  onClick={submitConfirm}
                  isLoading={isSubmitting}
                  loadingText="Confirming..."
                >
                  Submit Deposit Confirmation
                </UIButton>
              </div>
            </div>
          )}

          {isCancelling && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft p-3.5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-error">
                <AlertTriangle className="size-4" />
                <span>Cancel Bank Deposit Slip (Restores {formatCurrency(remainingAmount)} to Vault)</span>
              </div>
              <UIInput
                label="Cancellation Reason *"
                size="sm"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Explain why this slip is being cancelled..."
              />
              <div className="flex items-center justify-end gap-2">
                <UIButton
                  variant="outline"
                  size="xs"
                  onClick={() => setIsCancelling(false)}
                  disabled={isSubmitting}
                >
                  Back
                </UIButton>
                <UIButton
                  variant="destructive"
                  size="xs"
                  onClick={submitCancel}
                  isLoading={isSubmitting}
                  loadingText="Cancelling..."
                  disabled={isSubmitting || !cancelReason.trim()}
                >
                  Confirm Cancellation
                </UIButton>
              </div>
            </div>
          )}

          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "overview",
                  label: "Overview, Bank & Audit",
                  icon: <FileText className="size-3.5" />,
                },
                {
                  id: "denominations",
                  label: "Note Denominations",
                  icon: <Banknote className="size-3.5" />,
                  badge: denominations.length || undefined,
                },
                {
                  id: "withdrawals",
                  label: "Partial Withdrawals",
                  icon: <HandCoins className="size-3.5" />,
                  badge: withdrawals.length || undefined,
                },
              ]}
            />
          </div>

          {activeTab === "overview" ? (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="Bank Account & Transit Metadata"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Slip Number", value: doc.slipNumber || "—", mono: true },
                    { label: "Slip Status", value: statusMeta.label },
                    { label: "Destination Bank", value: bankName },
                    { label: "Account Title", value: bankAccount.accountName || "—" },
                    { label: "Account Number", value: bankAccount.accountNumber || "—", mono: Boolean(bankAccount.accountNumber) },
                    { label: "IFSC Code", value: bankAccount.ifscCode || "—", mono: Boolean(bankAccount.ifscCode) },
                    { label: "Bank Deposit Branch", value: doc.bankBranchName || bankAccount.branchName || "—" },
                    { label: "Physical Bag / Envelope Ref", value: doc.depositBagReference || "Direct Counter" },
                  ]}
                />

                <UIKeyValueList
                  title="Amounts, Confirmation & Audit"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Original Bagged Amount", value: formatCurrency(originalAmount), mono: true },
                    { label: "Withdrawn Back Amount", value: formatCurrency(totalWithdrawn), mono: true },
                    { label: "Net Transit / Deposited Value", value: formatCurrency(remainingAmount), mono: true },
                    {
                      label: "Slip Timestamp (IST)",
                      value: `${formatISTDate(doc.slipDate)}${timeText ? ` at ${timeText}` : ""}`,
                      mono: true,
                    },
                    {
                      label: "Branch & Business Day",
                      value: [
                        branchObj?.name || "Main Branch",
                        bdayObj?.businessDayNo ? `Day ${bdayObj.businessDayNo}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    },
                    { label: "Prepared By", value: formatActor(doc.createdBy) },
                    ...(isDeposited
                      ? [
                          { label: "Bank Reference / UTR", value: resolvedBankRef || "—", mono: Boolean(resolvedBankRef) },
                          {
                            label: "Confirmed At (IST)",
                            value: `${formatISTDate(resolvedConfirmedDate)}${
                              doc.depositedBy ? ` by ${formatActor(doc.depositedBy)}` : ""
                            }`,
                            mono: true,
                          },
                        ]
                      : []),
                    { label: "Narration / Remarks", value: doc.narration || "—" },
                  ]}
                />

                {(prepJv || depJv || isCancelled) && (
                  <UIKeyValueList
                    title="Accounting Journals & Lifecycle"
                    layout="bordered"
                    size="sm"
                    className="xl:col-span-2"
                    items={[
                      {
                        label: "Step 1 Journal (Frozen Cash → Cash-In-Transit)",
                        value: prepJv ? `${prepJv.voucherNumber} (${prepJv.status || "POSTED"})` : "—",
                        mono: Boolean(prepJv),
                      },
                      {
                        label: "Step 2 Journal (Cash-In-Transit → Bank)",
                        value: depJv ? `${depJv.voucherNumber} (${depJv.status || "POSTED"})` : "Pending bank confirmation",
                        mono: Boolean(depJv),
                      },
                      ...(isCancelled
                        ? [
                            {
                              label: "Cancelled By & At",
                              value: `${formatActor(doc.cancelledBy)} · ${formatISTDateTime(doc.cancelledAt)}`,
                            },
                            { label: "Cancellation Reason", value: doc.cancellationReason || "—" },
                          ]
                        : []),
                    ]}
                  />
                )}
              </div>
            </div>
          ) : activeTab === "denominations" ? (
            <UIScrollableTableCard
              className="flex-1 min-h-0"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <Banknote className="size-3.5 text-primary" />
                    <span>Bagged Denomination Note Breakdown</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    {denominations.length} denom(s) · {totalNotes} notes
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                  <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">
                    Count / Pieces
                  </UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                    Subtotal (₹)
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {denominations.length === 0 ? (
                  <UITableEmpty
                    colSpan={3}
                    icon={<Banknote className="size-8 text-text-muted/60" />}
                    title="No denomination breakdown recorded"
                  />
                ) : (
                  denominations.map((d, idx) => {
                    const noteVal = Number(d.denomination || 0);
                    const count = Number(d.quantity || 0);
                    const sub = Number(d.subtotal ?? noteVal * count);
                    return (
                      <UITableRow key={`${noteVal}-${idx}`}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-text">
                          ₹{noteVal}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text-muted">
                          × {count}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text tabular-nums">
                          {formatCurrency(sub)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
              {denominations.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                    <td className="py-2.5 px-4 text-text">Total Bagged Notes</td>
                    <td className="py-2.5 px-4 text-center font-mono">{totalNotes} pcs</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-primary">
                      {formatCurrency(originalAmount)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </UIScrollableTableCard>
          ) : (
            <UIScrollableTableCard
              className="flex-1 min-h-0"
              header={
                <>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                    <HandCoins className="size-3.5 text-warning" />
                    <span>Partial Withdrawals From Deposit Bag</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-text">
                    Total Withdrawn: {formatCurrency(totalWithdrawn)}
                  </span>
                </>
              }
            >
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Withdrawn At (IST)</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Withdrawn By</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">Notes Breakup</UITableHead>
                  <UITableHead className="py-2.5 px-4 text-[10.5px]">JV # &amp; Narration</UITableHead>
                  <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">
                    Amount
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {withdrawals.length === 0 ? (
                  <UITableEmpty
                    colSpan={5}
                    icon={<HandCoins className="size-8 text-text-muted/60" />}
                    title="No partial withdrawals taken"
                    description="100% of the bagged cash remains intact in this deposit slip."
                  />
                ) : (
                  withdrawals.map((w, idx) => {
                    const wDenoms = Array.isArray(w.denominations) ? w.denominations : [];
                    const jv =
                      w.journalVoucherId && typeof w.journalVoucherId === "object"
                        ? w.journalVoucherId
                        : null;
                    return (
                      <UITableRow key={idx}>
                        <UITableCell mono className="py-2.5 px-4 text-xs text-text-muted whitespace-nowrap">
                          {formatISTDateTime(w.withdrawnAt)}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs font-medium text-text">
                          {formatActor(w.withdrawnBy)}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs font-mono text-text-muted">
                          {wDenoms.length > 0
                            ? wDenoms.map((d) => `₹${d.denomination}×${d.quantity}`).join(", ")
                            : "—"}
                        </UITableCell>
                        <UITableCell className="py-2.5 px-4 text-xs text-text-muted">
                          <div>{w.narration || "—"}</div>
                          {jv?.voucherNumber && (
                            <div className="font-mono text-[10.5px] text-primary">
                              JV {jv.voucherNumber}
                            </div>
                          )}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-warning tabular-nums whitespace-nowrap">
                          {formatCurrency(w.amount)}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UIScrollableTableCard>
          )}
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            startIcon={<Printer className="size-3.5" />}
          >
            Print Slip
          </UIButton>

          {isPrepared && !isConfirming && !isCancelling && (
            <>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsWithdrawOpen(true)}
                startIcon={<HandCoins className="size-3.5" />}
              >
                Partial Withdraw
              </UIButton>
              <UIButton
                type="button"
                variant="outline"
                size="sm"
                className="text-error border-error/40 hover:bg-error-soft"
                onClick={() => setIsCancelling(true)}
              >
                Cancel Slip
              </UIButton>
              <UIButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setIsConfirming(true)}
              >
                Confirm Deposit
              </UIButton>
            </>
          )}
        </div>

        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>

      <WithdrawFromSlipModal
        isOpen={isWithdrawOpen}
        onClose={() => setIsWithdrawOpen(false)}
        slip={{ ...doc, remainingAmount }}
        onSuccess={async () => {
          await refreshDoc();
          onSuccess?.();
        }}
      />
    </>
  );
};

export const ViewBankDepositSlipDialog = ({
  isOpen,
  onClose,
  slip,
  slipId,
  onConfirmDeposit,
  onCancelSlip,
  onSuccess,
}) => {
  const resolvedId = slipId || slip?._id || slip?.id || "bds";

  return (
    <UIModal
      isOpen={isOpen && Boolean(slip || slipId)}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (slip || slipId) && (
        <ViewBankDepositSlipContent
          key={String(resolvedId)}
          onClose={onClose}
          slip={slip}
          slipId={slipId}
          onConfirmDeposit={onConfirmDeposit}
          onCancelSlip={onCancelSlip}
          onSuccess={onSuccess}
        />
      )}
    </UIModal>
  );
};

export default ViewBankDepositSlipDialog;
