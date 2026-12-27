import { useState, useMemo, useRef } from "react";
import dayjs from "dayjs";
import {
  Landmark,
  RefreshCw,
  ChevronRight,
  Clock,
  ArrowRight,
  Truck,
} from "lucide-react";
import {
  UIButton,
  UIAlert,
  UITabs,
  UITable,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UITableScrollArea,
} from "@/components/ui";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import { BranchBadge } from "@/components/shared";

const CashInTransitDesktopPage = ({
  cashInTransitSlips = [],
  companyTransferInTransitSlips = [],
  totalCompanyTransferCIT,
  isLoading = false,
  error = "",
  handleRefresh,
  handleViewDetails,
  handleViewCompanyTransferDetails,
}) => {
  const [activeTab, setActiveTab] = useState("bank");
  const tableContainerRef = useRef(null);

  const bankTotal = useMemo(
    () =>
      (cashInTransitSlips || []).reduce(
        (sum, s) => sum + Number(s?.remainingAmount ?? s?.amount ?? 0),
        0,
      ),
    [cashInTransitSlips],
  );

  const companyTransferTotal = useMemo(() => {
    if (typeof totalCompanyTransferCIT === "number" && totalCompanyTransferCIT > 0) {
      return totalCompanyTransferCIT;
    }
    return (companyTransferInTransitSlips || []).reduce(
      (sum, s) => sum + Number(s?.amount ?? 0),
      0,
    );
  }, [companyTransferInTransitSlips, totalCompanyTransferCIT]);

  const combinedTransit = bankTotal + companyTransferTotal;

  return (
    <div className="w-full h-full max-h-full flex-1 flex flex-col min-h-0 bg-bg px-2 sm:px-3 pt-0 pb-1 gap-2.5 text-text font-sans overflow-hidden">
      {/* ── 1. Compact 4-Card Statistics Grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <Truck className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-warning truncate">
              Total Cash in Transit
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono tabular-nums text-text leading-tight">
              {formatCurrency(combinedTransit)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Bank + Company HQ transit
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-info-soft text-info flex items-center justify-center shrink-0">
            <Landmark className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-text-muted truncate">
              Bank Deposit Slips Transit
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono tabular-nums text-text leading-tight">
              {formatCurrency(bankTotal)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {cashInTransitSlips.length} slip(s) awaiting bank clear
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-success-soft text-success flex items-center justify-center shrink-0">
            <Truck className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-success truncate">
              Company Cash Slips Transit
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono tabular-nums text-primary leading-tight">
              {formatCurrency(companyTransferTotal)}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              {companyTransferInTransitSlips.length} slip(s) awaiting HQ receipt
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-3 flex items-center gap-3 shadow-2xs transition-colors">
          <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Clock className="size-4.5 stroke-[1.8]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-medium text-primary truncate">
              Pending Slips Count
            </div>
            <div className="text-xl sm:text-[22px] font-bold font-mono tabular-nums text-text leading-tight">
              {cashInTransitSlips.length + companyTransferInTransitSlips.length}
            </div>
            <div className="text-[10px] text-text-muted truncate mt-0.5">
              Across bank &amp; HQ remittances
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Tabs & Refresh Toolbar ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <UITabs
          activeTab={activeTab}
          onChange={setActiveTab}
          size="sm"
          tabs={[
            {
              id: "bank",
              label: "Bank Deposit Slips In Transit",
              icon: <Landmark className="size-3.5" />,
              badge: cashInTransitSlips.length || undefined,
            },
            {
              id: "company-transfer",
              label: "Company Cash Slips In Transit",
              icon: <Truck className="size-3.5" />,
              badge: companyTransferInTransitSlips.length || undefined,
            },
          ]}
        />

        <UIButton
          type="button"
          variant="ghost"
          size="md"
          disabled={isLoading}
          onClick={handleRefresh}
          className="h-10 w-10 p-0 text-text-muted hover:text-text"
          title="Refresh transit slips"
        >
          <RefreshCw
            className={cn(
              "size-4 text-text-muted hover:text-primary",
              isLoading && "animate-spin text-primary",
            )}
          />
        </UIButton>
      </div>

      {error && (
        <div className="shrink-0">
          <UIAlert intent="danger" title="Transit Fetch Error" description={error} />
        </div>
      )}

      {/* ── 3. Fixed-Height Scrollable Table Container ── */}
      <div className="flex-1 min-h-0 rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden flex flex-col">
        <UITableScrollArea containerRef={tableContainerRef}>
          {activeTab === "bank" && (
            <UITable
              stickyHeader
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
              className="w-full"
            >
              <UITableHeader
                sticky
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs border-b border-border"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text-muted uppercase tracking-wider bg-surface-alt/70 h-10">
                  <UITableHead sticky>Slip No &amp; Date</UITableHead>
                  <UITableHead sticky>Source Branch</UITableHead>
                  <UITableHead sticky>To Bank A/c</UITableHead>
                  <UITableHead sticky align="right">
                    In Transit Amount
                  </UITableHead>
                  <UITableHead sticky align="right" className="w-[70px]">
                    Open
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {isLoading && cashInTransitSlips.length === 0 ? (
                  <UITableLoading colSpan={5} rows={6} />
                ) : cashInTransitSlips.length === 0 ? (
                  <UITableEmpty
                    colSpan={5}
                    title="No bank deposit cash in transit"
                    description="All prepared bank deposit slips have been confirmed or cancelled."
                  />
                ) : (
                  cashInTransitSlips.map((slip) => (
                    <UITableRow
                      key={slip._id}
                      onClick={() => handleViewDetails?.(slip._id)}
                      className="cursor-pointer hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                    >
                      <UITableCell className="py-2.5">
                        <div className="font-mono font-bold text-xs sm:text-sm text-text">
                          {slip.slipNumber}
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          {dayjs(slip.slipDate).format("DD MMM YYYY")}
                        </div>
                      </UITableCell>
                      <UITableCell className="py-2">
                        <BranchBadge branch={slip.branchId} />
                      </UITableCell>
                      <UITableCell className="py-2">
                        <div className="text-xs font-semibold text-text">
                          {slip.toBankAccountId?.accountName ||
                            slip.toBankAccountId?.bankMasterId?.name ||
                            slip.toBankAccountId?.bankName ||
                            slip.toBankAccount?.bankName ||
                            "-"}
                        </div>
                        <div className="text-[11px] font-mono text-text-muted mt-0.5">
                          A/c:{" "}
                          {slip.toBankAccountId?.accountNumber
                            ? `*${slip.toBankAccountId.accountNumber.slice(-4)}`
                            : "-"}
                        </div>
                      </UITableCell>
                      <UITableCell
                        align="right"
                        mono
                        className="font-bold text-xs sm:text-sm text-warning py-2"
                      >
                        {formatCurrency(slip.remainingAmount ?? slip.amount ?? 0)}
                      </UITableCell>
                      <UITableCell align="right" className="py-2">
                        <ChevronRight className="size-4 text-text-muted inline" />
                      </UITableCell>
                    </UITableRow>
                  ))
                )}
              </UITableBody>
            </UITable>
          )}

          {activeTab === "company-transfer" && (
            <UITable
              stickyHeader
              containerClassName="static overflow-visible rounded-none border-0 shadow-none bg-transparent isolate-auto"
              className="w-full"
            >
              <UITableHeader
                sticky
                className="sticky top-0 z-20 bg-surface-alt/95 backdrop-blur-xs select-none shadow-xs border-b border-border"
              >
                <UITableRow className="border-b border-border text-[11px] font-semibold text-text-muted uppercase tracking-wider bg-surface-alt/70 h-10">
                  <UITableHead sticky>Slip No &amp; Date</UITableHead>
                  <UITableHead sticky>Route (Reserve → Company Cash)</UITableHead>
                  <UITableHead sticky>Carrier &amp; Bag Seal</UITableHead>
                  <UITableHead sticky align="center">
                    Status
                  </UITableHead>
                  <UITableHead sticky align="right">
                    Amount in Transit
                  </UITableHead>
                  <UITableHead sticky align="right" className="w-[70px]">
                    Open
                  </UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {isLoading && companyTransferInTransitSlips.length === 0 ? (
                  <UITableLoading colSpan={6} rows={6} />
                ) : companyTransferInTransitSlips.length === 0 ? (
                  <UITableEmpty
                    colSpan={6}
                    title="No company cash transfers in transit"
                    description="All branch-to-company cash slips have been received, rejected, or cancelled."
                  />
                ) : (
                  companyTransferInTransitSlips.map((slip) => (
                    <UITableRow
                      key={slip._id}
                      onClick={() => handleViewCompanyTransferDetails?.(slip._id)}
                      className="cursor-pointer hover:bg-surface-hover/70 h-13 border-b border-border/60 last:border-b-0"
                    >
                      <UITableCell className="py-2.5">
                        <div className="font-mono font-bold text-xs sm:text-sm text-text">
                          {slip.slipNumber}
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          {formatISTDate(slip.slipDate || slip.createdAt)}
                        </div>
                      </UITableCell>
                      <UITableCell className="py-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <BranchBadge branch={slip.fromBranchId} />
                          <ArrowRight className="size-3 text-text-muted shrink-0" />
                          <span className="text-xs font-semibold text-primary">Company HQ Cash</span>
                        </div>
                      </UITableCell>
                      <UITableCell className="py-2">
                        <div className="text-xs font-medium text-text">
                          {slip.carrierName || "Direct Handover"}
                        </div>
                        <div className="text-[11px] font-mono text-text-muted mt-0.5">
                          {slip.bagSealReference ? `Seal: ${slip.bagSealReference}` : "—"}
                        </div>
                      </UITableCell>
                      <UITableCell align="center" className="py-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase border tracking-wider bg-warning-soft text-warning border-warning/30">
                          <span className="size-1.5 rounded-full bg-warning" />
                          <span>IN TRANSIT</span>
                        </span>
                      </UITableCell>
                      <UITableCell align="right" mono className="font-bold text-xs sm:text-sm text-primary py-2">
                        {formatCurrency(slip.amount || 0)}
                      </UITableCell>
                      <UITableCell align="right" className="py-2">
                        <ChevronRight className="size-4 text-text-muted inline" />
                      </UITableCell>
                    </UITableRow>
                  ))
                )}
              </UITableBody>
            </UITable>
          )}
        </UITableScrollArea>
      </div>
    </div>
  );
};

export default CashInTransitDesktopPage;
