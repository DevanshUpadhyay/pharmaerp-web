import { useEffect, useMemo, useState } from "react";
import {
  Repeat,
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  Printer,
  Copy,
  Check,
  Coins,
  FileText,
  XCircle,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalFooter,
  UIButton,
  UIBadge,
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
} from "@/utils";
import useCashExchange from "../hooks/useCashExchange";

const formatActor = (userObj, fallback = "Staff Cashier") => {
  if (!userObj) return fallback;
  if (typeof userObj === "object") {
    return userObj.name || userObj.fullName || userObj.email || fallback;
  }
  return String(userObj);
};

const ViewCashExchangeContent = ({ onClose, exchangeId, initialData }) => {
  const { getCashExchangeById } = useCashExchange();
  const targetId = exchangeId || initialData?._id || initialData?.id || "";

  const [fetchedState, setFetchedState] = useState({ id: null, data: null });
  const [activeTab, setActiveTab] = useState("breakdown");
  const [copiedKey, setCopiedKey] = useState("");

  useEffect(() => {
    if (!targetId) return;
    let cancelled = false;
    getCashExchangeById(targetId)
      .then((res) => {
        if (!cancelled && res) {
          setFetchedState({ id: targetId, data: res });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          uiToast.error(
            "Error Loading Details",
            typeof err === "string" ? err : err?.message || "Failed to load exchange details."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [targetId, getCashExchangeById]);

  const exchange = useMemo(() => {
    if (fetchedState.id === targetId && fetchedState.data) {
      return fetchedState.data;
    }
    return initialData || null;
  }, [fetchedState, targetId, initialData]);

  const isLoading = Boolean(targetId && fetchedState.id !== targetId && !initialData);

  const totalReceived = Number(exchange?.totalReceived || 0);
  const totalGiven = Number(exchange?.totalGiven || 0);
  const denominationsReceived = Array.isArray(exchange?.denominationsReceived)
    ? exchange.denominationsReceived
    : [];
  const denominationsGiven = Array.isArray(exchange?.denominationsGiven)
    ? exchange.denominationsGiven
    : [];

  const totalInNotes = denominationsReceived.reduce((s, d) => s + Number(d.quantity || 0), 0);
  const totalOutNotes = denominationsGiven.reduce((s, d) => s + Number(d.quantity || 0), 0);

  const isCancelled = String(exchange?.status || "").toUpperCase() === "CANCELLED";
  const branchObj =
    exchange?.branchId && typeof exchange.branchId === "object" ? exchange.branchId : null;
  const companyObj =
    exchange?.companyId && typeof exchange.companyId === "object" ? exchange.companyId : null;
  const shiftObj =
    exchange?.shiftId && typeof exchange.shiftId === "object" ? exchange.shiftId : null;

  const branchName = branchObj?.name || "Store Branch";
  const companyName = companyObj?.legalName || companyObj?.name || "";
  const ts = exchange?.exchangeDate || exchange?.createdAt;
  const timeText = formatISTTransactionTime(exchange?.createdAt, exchange?.exchangeDate);

  const handleCopy = (key, value) => {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(value));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  return (
    <>
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Cash Denomination Exchange</UIModalTitle>
          {exchange?.exchangeNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {exchange.exchangeNumber}
            </span>
          )}
          <UIBadge
            size="xs"
            color={exchange?.cashPartition === "frozen" ? "warning" : "info"}
            variant="soft"
          >
            {exchange?.cashPartition === "frozen" ? "Frozen Vault" : "Running Drawer"}
          </UIBadge>
          <UIBadge size="xs" color={isCancelled ? "error" : "success"} variant="dot">
            {isCancelled ? "Cancelled" : "Completed"}
          </UIBadge>
        </div>
        <UIModalDescription>
          {exchange
            ? `${branchName}${companyName ? ` · ${companyName}` : ""} · ${formatISTDate(ts)}${
                timeText ? ` ${timeText}` : ""
              }`
            : "Loading cash exchange denominations & audit history..."}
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
                    <Repeat className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-text truncate leading-snug font-mono">
                      {exchange?.exchangeNumber || "CASH-EX"}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <UIBadge size="xs" color={isCancelled ? "error" : "success"} variant="dot">
                        {isCancelled ? "Cancelled" : "Completed"}
                      </UIBadge>
                      <UIBadge size="xs" color="neutral" variant="outline">
                        Net ₹0 Drawer Impact
                      </UIBadge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Partition
                    </div>
                    <div className="font-semibold text-text truncate mt-0.5">
                      {exchange?.cashPartition === "frozen" ? "Frozen Reserve" : "Running Drawer"}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Branch
                    </div>
                    <div className="inline-flex items-center gap-1 font-medium text-text truncate max-w-full mt-0.5">
                      <Building2 className="size-3 shrink-0 text-text-muted" />
                      <span className="truncate">{branchName}</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      POS Shift
                    </div>
                    <div className="font-mono font-medium text-text truncate mt-0.5">
                      {shiftObj?.shiftName || (shiftObj?.shiftNo ? `Shift #${shiftObj.shiftNo}` : "—")}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Cashier
                    </div>
                    <div className="font-medium text-text truncate mt-0.5">
                      {formatActor(exchange?.createdBy)}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-alt/70 border border-border/80 px-3 py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-text-muted">Exchanged Value</span>
                    <span className="text-base font-bold font-mono tabular-nums text-primary shrink-0">
                      {formatCurrency(totalReceived)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60 text-[11px] text-text-muted">
                    <span>
                      In: <strong className="font-mono text-text">{formatCurrency(totalReceived)}</strong>
                    </span>
                    <span>
                      Out: <strong className="font-mono text-text">{formatCurrency(totalGiven)}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Notes Taken In</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-success">
                    {totalInNotes} pcs
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3">
                  <div className="text-[10.5px] font-medium text-text-muted">Change Handed Out</div>
                  <div className="mt-1 text-sm font-bold font-mono tabular-nums text-info">
                    {totalOutNotes} pcs
                  </div>
                </div>
              </div>

              {exchange?.exchangeNumber && (
                <div className="rounded-xl border border-border bg-surface p-3 space-y-2 text-xs">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
                    Quick Copy Reference
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("ex", exchange.exchangeNumber)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-alt/50 px-2.5 py-1 text-[11px] text-text-muted hover:text-text cursor-pointer"
                  >
                    {copiedKey === "ex" ? (
                      <Check className="size-3 text-success" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <strong className="font-mono text-text">{exchange.exchangeNumber}</strong>
                  </button>
                </div>
              )}
            </>
          )}
        </aside>

        {/* Right Detail Column */}
        <div className="lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col overflow-hidden p-5 sm:p-6 gap-4">
          {isCancelled && (
            <div className="shrink-0 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <XCircle className="size-4 shrink-0" />
                <span>
                  <strong>Cancelled:</strong> {exchange?.cancellationReason || "Exchange cancelled"}
                </span>
              </div>
              {exchange?.cancelledAt && (
                <span className="font-mono text-[11px]">{formatISTDateTime(exchange.cancelledAt)}</span>
              )}
            </div>
          )}

          <div className="shrink-0">
            <UITabs
              activeTab={activeTab}
              onChange={setActiveTab}
              size="sm"
              tabs={[
                {
                  id: "breakdown",
                  label: "Denominations In vs Out",
                  icon: <Coins className="size-3.5" />,
                },
                {
                  id: "audit",
                  label: "Notes, Shift & Audit",
                  icon: <FileText className="size-3.5" />,
                },
              ]}
            />
          </div>

          {activeTab === "breakdown" ? (
            <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-2 gap-4 overflow-hidden">
              {/* Table 1: Received from Customer */}
              <UIScrollableTableCard
                className="min-h-0 flex-1"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <ArrowDownToLine className="size-3.5 text-success" />
                      <span>Received From Customer</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-success">
                      {formatCurrency(totalReceived)}
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty</UITableHead>
                    <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Subtotal</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {denominationsReceived.length === 0 ? (
                    <UITableEmpty colSpan={3} title="No received notes recorded" />
                  ) : (
                    denominationsReceived.map((d, idx) => (
                      <UITableRow key={`${d.denomination}-${idx}`}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-text">
                          ₹{d.denomination}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text-muted">
                          × {d.quantity}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text tabular-nums">
                          {formatCurrency(d.subtotal ?? Number(d.denomination) * Number(d.quantity))}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
                {denominationsReceived.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                      <td className="py-2 px-4 text-text">Total Cash In</td>
                      <td className="py-2 px-4 text-center font-mono">{totalInNotes} pcs</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-success">
                        {formatCurrency(totalReceived)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </UIScrollableTableCard>

              {/* Table 2: Given to Customer */}
              <UIScrollableTableCard
                className="min-h-0 flex-1"
                header={
                  <>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                      <ArrowUpFromLine className="size-3.5 text-info" />
                      <span>Given To Customer</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-info">
                      {formatCurrency(totalGiven)}
                    </span>
                  </>
                }
              >
                <UITableHeader sticky>
                  <UITableRow hoverable={false} className="border-b-0">
                    <UITableHead className="py-2.5 px-4 text-[10.5px]">Note</UITableHead>
                    <UITableHead align="center" className="py-2.5 px-4 text-[10.5px]">Qty</UITableHead>
                    <UITableHead align="right" className="py-2.5 px-4 text-[10.5px]">Subtotal</UITableHead>
                  </UITableRow>
                </UITableHeader>
                <UITableBody>
                  {denominationsGiven.length === 0 ? (
                    <UITableEmpty colSpan={3} title="No given notes recorded" />
                  ) : (
                    denominationsGiven.map((d, idx) => (
                      <UITableRow key={`${d.denomination}-${idx}`}>
                        <UITableCell mono className="py-2.5 px-4 text-xs font-bold text-text">
                          ₹{d.denomination}
                        </UITableCell>
                        <UITableCell align="center" mono className="py-2.5 px-4 text-xs text-text-muted">
                          × {d.quantity}
                        </UITableCell>
                        <UITableCell align="right" mono className="py-2.5 px-4 text-xs font-bold text-text tabular-nums">
                          {formatCurrency(d.subtotal ?? Number(d.denomination) * Number(d.quantity))}
                        </UITableCell>
                      </UITableRow>
                    ))
                  )}
                </UITableBody>
                {denominationsGiven.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-border bg-surface-alt/60 text-xs font-bold">
                      <td className="py-2 px-4 text-text">Total Cash Out</td>
                      <td className="py-2 px-4 text-center font-mono">{totalOutNotes} pcs</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-info">
                        {formatCurrency(totalGiven)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </UIScrollableTableCard>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto auto-hide-scrollbar pr-0.5">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <UIKeyValueList
                  title="Exchange Metadata"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Exchange Number", value: exchange?.exchangeNumber || "—", mono: true },
                    { label: "Status", value: isCancelled ? "Cancelled" : "Completed" },
                    {
                      label: "Timestamp (IST)",
                      value: `${formatISTDate(ts)}${timeText ? ` at ${timeText}` : ""}`,
                      mono: true,
                    },
                    {
                      label: "Branch & Company",
                      value: [
                        branchName,
                        branchObj?.branchCode ? `(${branchObj.branchCode})` : "",
                        companyName ? `· ${companyName}` : "",
                      ]
                        .filter(Boolean)
                        .join(" "),
                    },
                    {
                      label: "POS Shift",
                      value:
                        [
                          shiftObj?.shiftName || (shiftObj?.shiftNo ? `Shift #${shiftObj.shiftNo}` : ""),
                          shiftObj?.status ? `(${shiftObj.status})` : "",
                        ]
                          .filter(Boolean)
                          .join(" ") || "—",
                    },
                    { label: "Cash Partition", value: exchange?.cashPartition === "frozen" ? "Frozen Reserve" : "Running Cash Drawer" },
                  ]}
                />

                <UIKeyValueList
                  title="Notes & Audit Trail"
                  layout="bordered"
                  size="sm"
                  items={[
                    { label: "Cashier Narration", value: exchange?.narration || "—" },
                    { label: "Internal Audit Notes", value: exchange?.notes || "—" },
                    { label: "Processed By", value: formatActor(exchange?.createdBy) },
                    { label: "Recorded At (IST)", value: formatISTDateTime(exchange?.createdAt), mono: true },
                    ...(isCancelled
                      ? [
                          { label: "Cancelled By", value: formatActor(exchange?.cancelledBy, "Authorized User") },
                          { label: "Cancelled At (IST)", value: formatISTDateTime(exchange?.cancelledAt), mono: true },
                          { label: "Cancellation Reason", value: exchange?.cancellationReason || "—" },
                        ]
                      : []),
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <UIModalFooter className="shrink-0 justify-between">
        <UIButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          startIcon={<Printer className="size-3.5" />}
        >
          Print Exchange Receipt
        </UIButton>
        <UIButton type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </>
  );
};

export const ViewCashExchangeModal = ({
  isOpen,
  onClose,
  exchangeId,
  initialData,
}) => {
  const targetId = exchangeId || initialData?._id || initialData?.id || "cash-exchange";

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      mobileSheet
      className="!w-[94vw] sm:!w-[90vw] !max-w-[90vw] !h-[90vh] !max-h-[90vh] min-h-0 flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && (
        <ViewCashExchangeContent
          key={String(targetId)}
          onClose={onClose}
          exchangeId={exchangeId}
          initialData={initialData}
        />
      )}
    </UIModal>
  );
};

export default ViewCashExchangeModal;
