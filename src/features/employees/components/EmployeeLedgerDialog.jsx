import { useState, useEffect, useMemo, useCallback } from "react";
import {
  FileSpreadsheet,
  Wallet,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  RefreshCw,
  Printer,
  Banknote,
  HandCoins,
  ExternalLink,
  Search,
  Landmark,
} from "lucide-react";
import {
  UIModal,
  UIButton,
  UIInput,
  UIBadge,
  UIAlert,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
  UITableLoading,
  UIScrollableTableCard,
  uiToast,
} from "@/components/ui";
import { apiClient, ENDPOINTS } from "@/services";
import { formatCurrency, formatISTDate } from "@/utils";
import { cn } from "@/lib/utils";
import employeeService from "../services/employeeService";
import {
  getDesignationLabel,
  getSalaryCycleShort,
  getEmployeeBalanceMeta,
} from "../constants/employee.constant";

const escapeHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const EmployeeLedgerContent = ({
  onClose,
  employee: propEmployee = null,
  resolvedEmployeeId,
  canPaySalary = false,
  onRecordSalary,
  onIssueAdvance,
  onOpenVoucher,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [employee, setEmployee] = useState(propEmployee || null);
  const [standing, setStanding] = useState(() =>
    getEmployeeBalanceMeta(propEmployee || {})
  );
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [activeTab, setActiveTab] = useState("ledger"); // 'ledger' | 'vouchers'
  const [voucherFilter, setVoucherFilter] = useState("ALL"); // 'ALL' | 'OPEN' | 'PAID'
  const [ledgerSortOrder, setLedgerSortOrder] = useState("desc"); // 'desc' | 'asc'
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState(null);

  const loadLedgerBundle = useCallback(async () => {
    if (!resolvedEmployeeId) return;
    const [empRes, ledgerRes, salRes] = await Promise.all([
      employeeService.getEmployeeById(resolvedEmployeeId),
      employeeService.getEmployeeLedger(resolvedEmployeeId, {
        page: 1,
        limit: 200,
        all: true,
      }),
      apiClient.get(ENDPOINTS.SALARY?.LIST || "/finance/salaries", {
        params: { employeeId: resolvedEmployeeId, page: 1, limit: 100 },
      }),
    ]);

    const empData = empRes?.data?.data || propEmployee;
    const ledgerPayload = ledgerRes?.data?.data || {};
    const entries = ledgerPayload?.entries || [];
    const liveStanding = getEmployeeBalanceMeta(
      ledgerPayload?.standing
        ? { ledgerStanding: ledgerPayload.standing }
        : empData || {}
    );

    return {
      employee: empData
        ? {
            ...empData,
            ...(ledgerPayload?.employee?.accountCode
              ? { accountCode: ledgerPayload.employee.accountCode }
              : {}),
            ...(ledgerPayload?.employee?.accountName
              ? { accountName: ledgerPayload.employee.accountName }
              : {}),
            ledgerStanding: ledgerPayload?.standing || empData.ledgerStanding,
            ...liveStanding,
          }
        : null,
      standing: liveStanding,
      entries: Array.isArray(entries) ? entries : [],
      vouchers: Array.isArray(salRes?.data?.data?.salaries)
        ? salRes.data.data.salaries
        : [],
    };
  }, [resolvedEmployeeId, propEmployee]);

  useEffect(() => {
    if (!resolvedEmployeeId) return;
    let cancelled = false;
    loadLedgerBundle()
      .then((res) => {
        if (cancelled || !res) return;
        setEmployee(res.employee);
        setStanding(res.standing);
        setLedgerEntries(res.entries);
        setVouchers(res.vouchers);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load employee ledger statement."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedEmployeeId, loadLedgerBundle]);

  const handleManualRefresh = async () => {
    if (!resolvedEmployeeId || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await loadLedgerBundle();
      if (res) {
        setEmployee(res.employee);
        setStanding(res.standing);
        setLedgerEntries(res.entries);
        setVouchers(res.vouchers);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load employee ledger statement."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculate = async () => {
    if (!resolvedEmployeeId || recalculating) return;
    setRecalculating(true);
    try {
      await employeeService.recalculateEmployeeLedger(resolvedEmployeeId);
      uiToast.success("Employee ledger balances recalculated");
      const res = await loadLedgerBundle();
      if (res) {
        setEmployee(res.employee);
        setStanding(res.standing);
        setLedgerEntries(res.entries);
        setVouchers(res.vouchers);
      }
      onSuccess?.();
    } catch (err) {
      uiToast.error(
        err?.response?.data?.message || err?.message || "Failed to recalculate ledger"
      );
    } finally {
      setRecalculating(false);
    }
  };

  const sortedLedgerEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = !q
      ? ledgerEntries
      : ledgerEntries.filter((row) =>
          `${row.voucherNumber || ""} ${row.narration || ""} ${
            row.voucherId?.voucherType || row.voucherType || ""
          }`
            .toLowerCase()
            .includes(q)
        );

    const list = [...filtered];
    list.sort((a, b) => {
      const timeDiff =
        new Date(a.voucherDate || a.createdAt || 0).getTime() -
        new Date(b.voucherDate || b.createdAt || 0).getTime();
      if (timeDiff !== 0) return ledgerSortOrder === "asc" ? timeDiff : -timeDiff;
      return ledgerSortOrder === "asc"
        ? String(a._id || "").localeCompare(String(b._id || ""))
        : String(b._id || "").localeCompare(String(a._id || ""));
    });
    return list;
  }, [ledgerEntries, ledgerSortOrder, searchTerm]);

  const filteredVouchers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (vouchers || []).filter((v) => {
      const nature = String(v.salaryMeta?.paymentNature || "SALARY").toUpperCase();
      const isAdv = nature === "ADVANCE" || nature === "SALARY_ADVANCE";
      if (voucherFilter === "ADVANCE" && !isAdv) return false;
      if (voucherFilter === "SALARY" && isAdv) return false;
      if (!q) return true;
      return `${v.expenseNumber || ""} ${v.title || ""} ${v.salaryMeta?.payPeriodMonth || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [vouchers, voucherFilter, searchTerm]);

  const baseSalary = Number(employee?.salaryConfig?.baseSalary || 0);
  const remainingSalaryAfterAdvance =
    baseSalary > 0 ? Math.max(0, Math.round((baseSalary - standing.advanceBalance) * 100) / 100) : 0;

  const handlePrintStatement = () => {
    const rowsHtml = [...ledgerEntries]
      .sort(
        (a, b) =>
          new Date(a.voucherDate || a.createdAt || 0).getTime() -
          new Date(b.voucherDate || b.createdAt || 0).getTime()
      )
      .map((row) => {
        const rb = Number(row.runningBalance ?? 0);
        const rbTag =
          Math.abs(rb) <= 0.005 ? "Settled" : rb > 0 ? "CR" : "DR";
        return `
          <tr>
            <td>${escapeHtml(formatISTDate(row.voucherDate || row.createdAt))}</td>
            <td>${escapeHtml(row.voucherId?.voucherType || row.voucherType || "ENTRY")}</td>
            <td style="font-family:monospace;font-weight:600">${escapeHtml(row.voucherNumber || "-")}</td>
            <td style="text-align:right;font-family:monospace">${row.debit ? escapeHtml(formatCurrency(row.debit)) : "-"}</td>
            <td style="text-align:right;font-family:monospace">${row.credit ? escapeHtml(formatCurrency(row.credit)) : "-"}</td>
            <td style="text-align:right;font-family:monospace;font-weight:700">${escapeHtml(formatCurrency(Math.abs(rb)))} ${rbTag}</td>
            <td>${escapeHtml(row.narration || "-")}</td>
          </tr>
        `;
      })
      .join("");

    const netText =
      standing.balanceType === "settled"
        ? "₹0.00 (Settled)"
        : `${formatCurrency(standing.outstandingAmount)} ${standing.shortTag} (${standing.roleLabel})`;

    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Employee Ledger — ${escapeHtml(employee?.fullName || "Staff")}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111827; padding: 24px; font-size: 12px; }
            h1 { margin: 0 0 4px 0; font-size: 18px; }
            .sub { color: #6b7280; margin-bottom: 16px; }
            .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
            .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; }
            .label { font-size: 10px; text-transform: uppercase; color: #6b7280; font-weight: 700; }
            .val { font-size: 15px; font-weight: 700; font-family: monospace; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border: 1px solid #e5e7eb; padding: 6px 8px; font-size: 11px; }
            th { background: #f9fafb; text-align: left; text-transform: uppercase; font-size: 10px; }
            @media print { body { padding: 8px; } }
          </style>
        </head>
        <body>
          <h1>Employee Account Statement — ${escapeHtml(employee?.fullName || "")}</h1>
          <div class="sub">
            Code: ${escapeHtml(employee?.employeeCode || "-")} |
            COA Account: ${escapeHtml(employee?.accountCode || employee?.employeeCode || "-")} |
            Role: ${escapeHtml(getDesignationLabel(employee?.designation))}
          </div>
          <div class="cards">
            <div class="card">
              <div class="label">Total Credited (Salary Earned)</div>
              <div class="val">${escapeHtml(formatCurrency(standing.totalCredit))}</div>
            </div>
            <div class="card">
              <div class="label">Total Debited (Advances & Payouts)</div>
              <div class="val">${escapeHtml(formatCurrency(standing.totalDebit))}</div>
            </div>
            <div class="card">
              <div class="label">Closing Net Balance</div>
              <div class="val">${escapeHtml(netText)}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Date (IST)</th>
                <th>Type</th>
                <th>Voucher #</th>
                <th style="text-align:right">Debit (Paid/Adv)</th>
                <th style="text-align:right">Credit (Earned)</th>
                <th style="text-align:right">Running Balance</th>
                <th>Narration</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="text-align:center">No ledger entries recorded.</td></tr>'}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const win = window.open("", "_blank", "width=980,height=720");
    if (!win) {
      uiToast.error("Pop-up blocked. Allow pop-ups to print employee ledger statement.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
  };

  const isCr = standing.balanceType === "cr";
  const isDr = standing.balanceType === "dr";

  return (
    <div className="p-5 sm:p-6 font-sans flex flex-col h-full w-full overflow-hidden">
      {/* 1. Modal Header Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-11 rounded-xl bg-primary-soft text-primary flex items-center justify-center font-bold shrink-0">
            <FileSpreadsheet className="size-6 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-text truncate">
                {employee?.fullName || "Employee Personal Ledger"}
              </h2>
              {employee?.employeeCode && (
                <UIBadge variant="soft" color="primary" className="font-mono text-xs font-semibold">
                  {employee.employeeCode}
                </UIBadge>
              )}
              {employee?.ledgerAccountId && (
                <UIBadge variant="outline" color="neutral" className="font-mono text-[11px]">
                  <Landmark className="size-3 mr-1" />
                  COA: {employee?.accountCode || employee?.employeeCode}
                </UIBadge>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-text-muted mt-1 flex-wrap">
              <span>{getDesignationLabel(employee?.designation)}</span>
              {employee?.phone && (
                <>
                  <span>·</span>
                  <span className="font-mono">{employee.phone}</span>
                </>
              )}
              <span>·</span>
              <span>Personal Account Statement (Dr = Paid/Advance, Cr = Salary Earned)</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <UIButton
            variant="outline"
            size="sm"
            startIcon={
              <RefreshCw className={cn("size-3.5 text-primary", loading && "animate-spin")} />
            }
            onClick={handleManualRefresh}
            disabled={loading}
          >
            Refresh
          </UIButton>
          <UIButton
            variant="outline"
            size="sm"
            startIcon={<Printer className="size-3.5" />}
            onClick={handlePrintStatement}
            disabled={loading}
          >
            Print Statement
          </UIButton>
          {canPaySalary && employee && (
            <>
              <UIButton
                variant="outline"
                size="sm"
                startIcon={<HandCoins className="size-3.5" />}
                onClick={() => onIssueAdvance?.(employee)}
              >
                Issue Advance
              </UIButton>
              <UIButton
                variant="primary"
                size="sm"
                startIcon={<Banknote className="size-3.5" />}
                onClick={() => onRecordSalary?.(employee)}
              >
                Record Salary
              </UIButton>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="shrink-0 pt-2">
          <UIAlert variant="danger">{error}</UIAlert>
        </div>
      )}

      {/* 2. Compact 4-Card Standing Summary */}
      <div className="shrink-0 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-primary/20 bg-primary-soft/25 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
            <span className="text-primary">Salary Earned (Cr)</span>
            <div className="size-7 rounded-lg bg-primary-soft text-primary flex items-center justify-center">
              <ArrowDownRight className="size-3.5" />
            </div>
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-primary tabular-nums">
            {formatCurrency(standing.totalCredit)}
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Cumulative salary accrued & opening Cr
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
            <span>Paid & Advances (Dr)</span>
            <div className="size-7 rounded-lg bg-surface-alt text-text flex items-center justify-center">
              <ArrowUpRight className="size-3.5" />
            </div>
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-text tabular-nums">
            {formatCurrency(standing.totalDebit)}
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Total cash/bank disbursements made
          </div>
        </div>

        <div
          className={cn(
            "rounded-xl border p-3.5 shadow-2xs",
            isCr
              ? "border-error/25 bg-error-soft/30"
              : isDr
                ? "border-warning/30 bg-warning-soft/30"
                : "border-success/25 bg-success-soft/25"
          )}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
            <span className={isCr ? "text-error" : isDr ? "text-warning" : "text-success"}>
              Net Account Balance
            </span>
            <div
              className={cn(
                "size-7 rounded-lg flex items-center justify-center",
                isCr
                  ? "bg-error-soft text-error"
                  : isDr
                    ? "bg-warning-soft text-warning"
                    : "bg-success-soft text-success"
              )}
            >
              <Scale className="size-3.5" />
            </div>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={cn(
                "text-xl font-bold font-mono tabular-nums",
                isCr ? "text-error" : isDr ? "text-warning" : "text-success"
              )}
            >
              {formatCurrency(standing.outstandingAmount)}
            </span>
            <UIBadge size="xs" variant="soft" color={standing.tone}>
              {standing.shortTag}
            </UIBadge>
          </div>
          <div className="mt-1 text-[11px] text-text-muted font-medium">
            {isCr
              ? "Legacy credit balance remaining"
              : isDr
                ? "Advance recoverable from next salary"
                : "No advance pending"}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-text-muted uppercase tracking-wider">
            <span>Monthly Salary & Left</span>
            <div className="size-7 rounded-lg bg-info-soft text-info flex items-center justify-center">
              <Wallet className="size-3.5" />
            </div>
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-text tabular-nums">
            {formatCurrency(baseSalary)}
            <span className="text-xs font-normal text-text-muted ml-1">
              {getSalaryCycleShort(employee?.salaryConfig?.salaryCycle)}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-medium font-mono">
            {isDr && baseSalary > 0 ? (
              <span className="text-primary">
                Next pay left: {formatCurrency(remainingSalaryAfterAdvance)}
              </span>
            ) : (
              <span className="text-text-muted">Vouchers recorded: {vouchers.length}</span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Tabs + Search Strip */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setActiveTab("ledger")}
            className={cn(
              "pb-1.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5",
              activeTab === "ledger"
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            )}
          >
            <CreditCard className="size-4" />
            <span>Account Ledger (Dr/Cr) ({ledgerEntries.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("vouchers")}
            className={cn(
              "pb-1.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5",
              activeTab === "vouchers"
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            )}
          >
            <Banknote className="size-4" />
            <span>Salary & Advance Vouchers ({vouchers.length})</span>
          </button>
        </div>

        <div className="w-full sm:w-64">
          <UIInput
            type="text"
            size="sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search voucher # or narration..."
            startIcon={<Search className="size-3.5 text-text-muted" />}
            isClearable
            onClear={() => setSearchTerm("")}
          />
        </div>
      </div>

      {/* 4. Tab Content */}
      <div className="flex-1 min-h-0 pt-3 flex flex-col overflow-hidden">
        {activeTab === "ledger" ? (
          <div className="flex flex-col h-full overflow-hidden">
            <div className="shrink-0 pb-2 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLedgerSortOrder("desc")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                    ledgerSortOrder === "desc"
                      ? "bg-primary text-primary-contrast shadow-xs"
                      : "bg-surface-alt text-text-muted hover:text-text"
                  )}
                >
                  Newest First
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerSortOrder("asc")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                    ledgerSortOrder === "asc"
                      ? "bg-primary text-primary-contrast shadow-xs"
                      : "bg-surface-alt text-text-muted hover:text-text"
                  )}
                >
                  Oldest First
                </button>
              </div>
              <span className="text-[11px] font-mono text-text-muted">
                {sortedLedgerEntries.length} Ledger Entries
              </span>
            </div>

            <UIScrollableTableCard className="flex-1 min-h-0 rounded-xl">
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="p-3 text-[11px]">Date (IST)</UITableHead>
                  <UITableHead className="p-3 text-[11px]">Voucher Type</UITableHead>
                  <UITableHead className="p-3 text-[11px]">Voucher #</UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">
                    Debit (Paid/Adv ₹)
                  </UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">
                    Credit (Salary ₹)
                  </UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">
                    Running Balance
                  </UITableHead>
                  <UITableHead className="p-3 text-[11px]">Narration</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {loading ? (
                  <UITableLoading colSpan={7} rows={6} />
                ) : sortedLedgerEntries.length === 0 ? (
                  <UITableEmpty
                    colSpan={7}
                    title="No employee ledger entries yet"
                    description="Issue an advance, record monthly salary, or set an opening balance to build this employee's ledger."
                  />
                ) : (
                  sortedLedgerEntries.map((row, idx) => {
                    const rb = Number(row.runningBalance ?? 0);
                    const rbType =
                      Math.abs(rb) <= 0.005 ? "SETTLED" : rb > 0 ? "CR" : "DR";
                    return (
                      <UITableRow key={row._id || idx}>
                        <UITableCell mono className="p-3 text-xs text-text-muted whitespace-nowrap">
                          {formatISTDate(row.voucherDate || row.createdAt)}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs font-semibold text-text whitespace-nowrap">
                          <UIBadge size="xs" variant="outline" color="neutral">
                            {row.voucherId?.voucherType || row.voucherType || "ENTRY"}
                          </UIBadge>
                        </UITableCell>
                        <UITableCell mono className="p-3 text-xs text-primary font-bold whitespace-nowrap">
                          {row.voucherNumber || "-"}
                        </UITableCell>
                        <UITableCell
                          align="right"
                          mono
                          className="p-3 text-xs font-bold text-warning whitespace-nowrap"
                        >
                          {row.debit > 0 ? formatCurrency(row.debit) : "—"}
                        </UITableCell>
                        <UITableCell
                          align="right"
                          mono
                          className="p-3 text-xs font-bold text-primary whitespace-nowrap"
                        >
                          {row.credit > 0 ? formatCurrency(row.credit) : "—"}
                        </UITableCell>
                        <UITableCell
                          align="right"
                          mono
                          className="p-3 text-xs font-bold whitespace-nowrap"
                        >
                          <span
                            className={cn(
                              rbType === "CR"
                                ? "text-error"
                                : rbType === "DR"
                                  ? "text-warning"
                                  : "text-success"
                            )}
                          >
                            {formatCurrency(Math.abs(rb))} {rbType}
                          </span>
                        </UITableCell>
                        <UITableCell className="p-3 text-xs text-text-muted max-w-[260px] truncate">
                          {row.narration || "-"}
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UIScrollableTableCard>
          </div>
        ) : (
          <div className="flex flex-col h-full overflow-hidden">
            <div className="shrink-0 pb-2 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {[
                  { id: "ALL", label: "All Vouchers" },
                  { id: "SALARY", label: "Salaries" },
                  { id: "ADVANCE", label: "Advances" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVoucherFilter(f.id)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      voucherFilter === f.id
                        ? "bg-primary text-primary-contrast shadow-xs"
                        : "bg-surface-alt text-text-muted hover:text-text"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-text-muted">
                {filteredVouchers.length} Vouchers
              </span>
            </div>

            <UIScrollableTableCard className="flex-1 min-h-0 rounded-xl">
              <UITableHeader sticky>
                <UITableRow hoverable={false} className="border-b-0">
                  <UITableHead className="p-3 text-[11px]">Voucher #</UITableHead>
                  <UITableHead className="p-3 text-[11px]">Nature & Month</UITableHead>
                  <UITableHead className="p-3 text-[11px]">Date (IST)</UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">Amount</UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">Paid Now</UITableHead>
                  <UITableHead className="p-3 text-[11px]">Status</UITableHead>
                  <UITableHead align="right" className="p-3 text-[11px]">Action</UITableHead>
                </UITableRow>
              </UITableHeader>
              <UITableBody>
                {loading ? (
                  <UITableLoading colSpan={7} rows={5} />
                ) : filteredVouchers.length === 0 ? (
                  <UITableEmpty
                    colSpan={7}
                    title="No salary or advance vouchers"
                    description="Recorded salary and advance vouchers appear here."
                  />
                ) : (
                  filteredVouchers.map((v) => {
                    const isCancelled = v.status === "CANCELLED";
                    return (
                      <UITableRow key={v._id}>
                        <UITableCell mono className="p-3 text-xs font-bold text-text whitespace-nowrap">
                          {v.expenseNumber}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <UIBadge size="xs" variant="outline" color="neutral">
                              {v.salaryMeta?.paymentNature || "SALARY"}
                            </UIBadge>
                            {v.salaryMeta?.payPeriodMonth && (
                              <span className="font-mono text-text-muted">
                                {v.salaryMeta.payPeriodMonth}
                              </span>
                            )}
                          </div>
                        </UITableCell>
                        <UITableCell mono className="p-3 text-xs text-text-muted whitespace-nowrap">
                          {formatISTDate(v.expenseDate)}
                        </UITableCell>
                        <UITableCell align="right" mono className="p-3 text-xs font-semibold whitespace-nowrap">
                          {formatCurrency(v.totalAmount || 0)}
                        </UITableCell>
                        <UITableCell align="right" mono className="p-3 text-xs text-success font-semibold whitespace-nowrap">
                          {formatCurrency(v.paidAmount || 0)}
                        </UITableCell>
                        <UITableCell className="p-3 text-xs whitespace-nowrap">
                          <UIBadge
                            size="xs"
                            color={isCancelled ? "error" : "success"}
                          >
                            {isCancelled ? "Cancelled" : "Paid"}
                          </UIBadge>
                        </UITableCell>
                        <UITableCell align="right" className="p-3 text-xs whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {onOpenVoucher && (
                              <UIButton
                                size="xs"
                                variant="ghost"
                                startIcon={<ExternalLink className="size-3" />}
                                onClick={() => onOpenVoucher(v)}
                              >
                                Slip
                              </UIButton>
                            )}
                          </div>
                        </UITableCell>
                      </UITableRow>
                    );
                  })
                )}
              </UITableBody>
            </UIScrollableTableCard>
          </div>
        )}
      </div>

      {/* 5. Footer */}
      <div className="shrink-0 flex items-center justify-between gap-2 pt-3 border-t border-border mt-3">
        <UIButton
          type="button"
          variant="ghost"
          size="sm"
          loading={recalculating}
          disabled={recalculating || loading}
          startIcon={<RefreshCw className="size-3.5" />}
          onClick={handleRecalculate}
        >
          Recalculate Running Balance
        </UIButton>

        <UIButton type="button" variant="outline" size="md" onClick={onClose}>
          Close
        </UIButton>
      </div>
    </div>
  );
};

export const EmployeeLedgerDialog = ({
  isOpen,
  onClose,
  employee = null,
  employeeId = null,
  canPaySalary = false,
  onRecordSalary,
  onIssueAdvance,
  onOpenVoucher,
  onSuccess,
}) => {
  const resolvedEmployeeId = employee?._id || employee?.id || employeeId;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      className="w-[96vw] max-w-6xl lg:w-[1150px] h-[88vh] min-h-[620px] max-h-[88vh] flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      {isOpen && resolvedEmployeeId && (
        <EmployeeLedgerContent
          key={String(resolvedEmployeeId)}
          onClose={onClose}
          employee={employee}
          resolvedEmployeeId={resolvedEmployeeId}
          canPaySalary={canPaySalary}
          onRecordSalary={onRecordSalary}
          onIssueAdvance={onIssueAdvance}
          onOpenVoucher={onOpenVoucher}
          onSuccess={onSuccess}
        />
      )}
    </UIModal>
  );
};

export default EmployeeLedgerDialog;
