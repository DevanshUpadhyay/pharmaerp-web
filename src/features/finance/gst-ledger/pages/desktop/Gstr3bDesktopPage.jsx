import React from "react";
import { Link } from "react-router-dom";
import AppDesktopHeader from "@/layouts/app/desktop/AppDesktopHeader";
import { ROUTES } from "@/constants";
import { useGstr3b } from "../../hooks/useGstr3b";
import Gstr3bDrillDownModal from "../../components/Gstr3bDrillDownModal";
import { CompanyFilterSelect } from "@/components/shared";
import {
  FiCalendar,
  FiDownload,
  FiRefreshCw,
  FiFileText,
  FiCheckCircle,
  FiAlertCircle,
  FiLayers,
  FiExternalLink,
  FiPrinter,
} from "react-icons/fi";
import { FaRupeeSign } from "react-icons/fa";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
};

export const Gstr3bDesktopPage = () => {
  const {
    financialYears,
    selectedFy,
    setSelectedFy,
    returnPeriods,
    selectedPeriod,
    setSelectedPeriod,
    activePeriodObj,
    branches,
    branchId,
    setBranchId,
    companyId,
    setCompanyId,
    currentBranch,
    summaryData,
    loading,
    error,
    refetch,
    drillDownData,
    isDrillDownOpen,
    openDrillDown,
    closeDrillDown,
    exportToExcel,
    exportToPdf,
  } = useGstr3b();

  const cards = summaryData?.summaryCards;
  const sec31 = summaryData?.section31;
  const sec4 = summaryData?.section4;
  const taxLiab = summaryData?.taxLiability;
  const recon = summaryData?.reconciliation;

  return (
    <div className="flex flex-col h-screen bg-surface-alt dark:bg-background text-text transition-colors overflow-hidden">
      {/* 1. Desktop App Header */}
      <AppDesktopHeader />

      {/* 2. Top Banner / Page Title & Controls */}
      <div className="shrink-0 bg-surface border-b border-border px-6 py-4 space-y-4 transition-colors">
        {/* GST Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-border/60 pb-3">
          <Link
            to={ROUTES.GSTR1}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 bg-surface-alt text-text-muted hover:bg-surface-hover border border-border"
          >
            <FiFileText className="w-4 h-4" />
            GSTR-1 (Sales)
          </Link>
          <Link
            to={ROUTES.GSTR2}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 bg-surface-alt text-text-muted hover:bg-surface-hover border border-border"
          >
            <FiFileText className="w-4 h-4" />
            GSTR-2 (Purchases)
          </Link>
          <Link
            to={ROUTES.GSTR3B}
            className="px-4 py-2 text-xs font-bold rounded-lg transition flex items-center gap-2 bg-primary text-primary-contrast shadow-xs"
          >
            <FiLayers className="w-4 h-4" />
            GSTR-3B (Summary Return)
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center size-11 rounded-2xl bg-primary text-primary-contrast shadow-md shadow-primary/20">
              <FiLayers className="size-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-text">
                  GSTR-3B
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-soft text-primary border border-primary/25">
                  GST Summary Return
                </span>
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                Monthly self-declaration of outward supplies, input tax credit, and tax liability
              </p>
            </div>
          </div>

          {/* Period and Filter Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Financial Year Selector */}
            <div className="flex items-center gap-1.5 bg-surface-alt px-3 py-1.5 rounded-xl border border-border">
              <span className="text-[11px] font-bold text-text-muted uppercase">FY:</span>
              <select
                value={selectedFy}
                onChange={(e) => setSelectedFy(e.target.value)}
                className="bg-transparent text-xs font-bold text-text focus:outline-none cursor-pointer"
              >
                {financialYears.map((fy) => (
                  <option key={fy} value={fy} className="bg-surface text-text">
                    {fy}
                  </option>
                ))}
              </select>
            </div>

            {/* Return Period Month Selector */}
            <div className="flex items-center gap-1.5 bg-surface-alt px-3 py-1.5 rounded-xl border border-border">
              <FiCalendar className="size-3.5 text-primary" />
              <span className="text-[11px] font-bold text-text-muted uppercase">Period:</span>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="bg-transparent text-xs font-bold text-text focus:outline-none cursor-pointer"
              >
                {returnPeriods.map((p) => (
                  <option key={p.key} value={p.key} className="bg-surface text-text">
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Workspace Level Company Filter (Zero width/elements at Company level) */}
            <CompanyFilterSelect
              value={companyId || "all"}
              onChange={(val) => setCompanyId(val || "all")}
              size="sm"
              className="w-[170px] sm:w-[195px]"
            />

            {/* Branch Selector */}
            <div className="flex items-center gap-1.5 bg-surface-alt px-3 py-1.5 rounded-xl border border-border">
              <select
                value={branchId || "all"}
                onChange={(e) => setBranchId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-text focus:outline-none cursor-pointer max-w-[150px] truncate"
              >
                <option value="all" className="bg-surface text-text">
                  All Branches
                </option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id} className="bg-surface text-text">
                    {b.name} {b._id === currentBranch?._id ? "(Current)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={refetch}
              disabled={loading}
              title="Refresh return calculations"
              className="p-2 text-text-muted hover:text-text bg-surface-alt hover:bg-surface-hover rounded-xl border border-border transition-colors cursor-pointer"
            >
              <FiRefreshCw className={`size-4 ${loading ? "animate-spin text-primary" : ""}`} />
            </button>

            {/* Export Excel */}
            <button
              type="button"
              onClick={exportToExcel}
              disabled={loading || !summaryData}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <FiDownload className="size-3.5" />
              <span>Export Excel</span>
            </button>

            {/* Export PDF / Print */}
            <button
              type="button"
              onClick={exportToPdf}
              disabled={loading || !summaryData}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <FiPrinter className="size-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {/* Error notification */}
        {error && (
          <div className="p-4 rounded-xl bg-error-soft border border-error/25 text-error text-xs flex items-center gap-3">
            <FiAlertCircle className="size-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* ── SUMMARY CARDS ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3.5">
          {/* Card 1: Total Taxable Outward */}
          <div className="bg-surface p-3.5 rounded-2xl border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Total Taxable Outward
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-text font-mono">
                {formatCurrency(cards?.totalTaxableOutward?.value || 0)}
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-border/60 text-[10px] text-text-muted flex justify-between font-mono">
              <span>Tax: {formatCurrency(cards?.totalTaxableOutward?.totalTax || 0)}</span>
              <span>IGST: {formatCurrency(cards?.totalTaxableOutward?.igst || 0)}</span>
            </div>
          </div>

          {/* Card 2: Output GST */}
          <div className="bg-surface p-3.5 rounded-2xl border border-primary/25 bg-primary-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
              Output GST Liability
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-primary font-mono">
                {formatCurrency(cards?.outputGst?.value || 0)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded-md">
                <FaRupeeSign className="size-3" />
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-primary/25 dark:border-border/60 text-[10px] text-primary/80 flex justify-between font-mono">
              <span>C: {formatCurrency(cards?.outputGst?.cgst || 0)}</span>
              <span>S: {formatCurrency(cards?.outputGst?.sgst || 0)}</span>
            </div>
          </div>

          {/* Card 3: Eligible ITC */}
          <div className="bg-surface p-3.5 rounded-2xl border border-info/25 bg-info-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-info uppercase tracking-wider">
              Eligible ITC
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-primary font-mono">
                {formatCurrency(cards?.eligibleItc?.value || 0)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded-md">
                <FaRupeeSign className="size-3" />
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-primary/25 dark:border-border/60 text-[10px] text-primary/80 flex justify-between font-mono">
              <span>C: {formatCurrency(cards?.eligibleItc?.cgst || 0)}</span>
              <span>S: {formatCurrency(cards?.eligibleItc?.sgst || 0)}</span>
            </div>
          </div>

          {/* Card 4: ITC Reversal */}
          <div className="bg-surface p-3.5 rounded-2xl border border-error/25 bg-error-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-error uppercase tracking-wider">
              ITC Reversal
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-error font-mono">
                {formatCurrency(cards?.itcReversal?.value || 0)}
              </span>
              <span className="p-1 bg-error-soft text-error rounded-md">
                <FaRupeeSign className="size-3" />
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-error/25 dark:border-border/60 text-[10px] text-error/80 flex justify-between font-mono">
              <span>C: {formatCurrency(cards?.itcReversal?.cgst || 0)}</span>
              <span>S: {formatCurrency(cards?.itcReversal?.sgst || 0)}</span>
            </div>
          </div>

          {/* Card 5: Net ITC */}
          <div className="bg-surface p-3.5 rounded-2xl border border-primary/25 bg-primary-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
              Net ITC Available
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-primary font-mono">
                {formatCurrency(cards?.netItc?.value || 0)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded-md">
                <FaRupeeSign className="size-3" />
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-primary/25 dark:border-border/60 text-[10px] text-primary/80 flex justify-between font-mono">
              <span>C: {formatCurrency(cards?.netItc?.cgst || 0)}</span>
              <span>S: {formatCurrency(cards?.netItc?.sgst || 0)}</span>
            </div>
          </div>

          {/* Card 6: Net GST Liability */}
          <div className="bg-surface p-3.5 rounded-2xl border border-warning/25 bg-warning-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-bold text-warning uppercase tracking-wider">
              Net GST Liability (Cash)
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-black text-warning font-mono">
                {formatCurrency(cards?.netGstLiability?.value || 0)}
              </span>
              <span className="p-1 bg-warning-soft text-warning rounded-md">
                <FaRupeeSign className="size-3" />
              </span>
            </div>
            <div className="mt-2 pt-2 border-t border-warning/25 dark:border-border/60 text-[10px] text-warning/80 flex justify-between font-mono">
              <span>C: {formatCurrency(cards?.netGstLiability?.cgst || 0)}</span>
              <span>S: {formatCurrency(cards?.netGstLiability?.sgst || 0)}</span>
            </div>
          </div>
        </div>

        {/* ── SECTION 3.1: OUTWARD SUPPLIES ── */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden transition-colors">
          <div className="px-6 py-4 border-b border-border bg-surface-alt/50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text">
                3.1 Details of outward supplies and inward supplies liable to reverse charge
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Aggregated from existing sales invoices, exports, nil/exempt classifications, and RCM inward supplies
              </p>
            </div>
            <span className="text-[11px] font-mono text-text-muted">
              {sec31?.total?.voucherCount || 0} vouchers
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-alt/80 text-text-muted border-b border-border font-bold">
                <tr>
                  <th className="py-3 px-4 w-[80px]">Code</th>
                  <th className="py-3 px-4 min-w-[280px]">Nature of Supplies</th>
                  <th className="py-3 px-4 text-right font-mono">Taxable Value (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">IGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">CGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">SGST/UTGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Cess (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Total Tax (₹)</th>
                  <th className="py-3 px-4 text-center w-[90px]">Drill-Down</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-border/60">
                {(sec31?.rows || []).map((row) => (
                  <tr
                    key={row.code}
                    className="hover:bg-surface-hover/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-text-muted">
                      {row.code}
                    </td>
                    <td className="py-3 px-4 font-medium text-text">
                      {row.description}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-text">
                      {formatCurrency(row.taxable)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-primary font-semibold">
                      {formatCurrency(row.igst)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cgst)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text">
                      {formatCurrency(row.sgst)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cess)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-text">
                      {formatCurrency(row.totalTax)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => openDrillDown(row)}
                        title="Inspect underlying vouchers"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-primary bg-primary-soft hover:bg-primary-soft border border-primary/25 transition-colors cursor-pointer"
                      >
                        <span>{row.voucherCount || 0}</span>
                        <FiExternalLink className="size-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-surface-alt/90 font-bold border-t-2 border-border text-text">
                <tr>
                  <td className="py-3 px-4 font-mono">{sec31?.total?.code || "Total"}</td>
                  <td className="py-3 px-4">{sec31?.total?.description || "Total"}</td>
                  <td className="py-3 px-4 text-right font-mono text-sm">{formatCurrency(sec31?.total?.taxable || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono text-primary">{formatCurrency(sec31?.total?.igst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec31?.total?.cgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec31?.total?.sgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec31?.total?.cess || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-black">{formatCurrency(sec31?.total?.totalTax || 0)}</td>
                  <td className="py-3 px-4 text-center font-mono text-xs text-text-muted">{sec31?.total?.voucherCount || 0}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* ── SECTION 4: ELIGIBLE ITC ── */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden transition-colors">
          <div className="px-6 py-4 border-b border-border bg-surface-alt/50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text">
                4. Eligible Input Tax Credit (ITC)
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Details of ITC available, ITC reversed, and Net ITC as per purchase bills and GSTR-2 ledgers
              </p>
            </div>
            <span className="text-[11px] font-mono text-primary font-bold">
              Net ITC: {formatCurrency(sec4?.netItc?.totalItc || 0)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-alt/80 text-text-muted border-b border-border font-bold">
                <tr>
                  <th className="py-3 px-4 w-[90px]">Code</th>
                  <th className="py-3 px-4 min-w-[320px]">Details</th>
                  <th className="py-3 px-4 text-right font-mono">IGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">CGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">SGST/UTGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Cess (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Total ITC (₹)</th>
                  <th className="py-3 px-4 text-center w-[90px]">Drill-Down</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-border/60">
                {/* 4(A) Header */}
                <tr className="bg-surface-alt/50 font-bold text-text">
                  <td colSpan={8} className="py-2.5 px-4 text-xs">
                    (A) ITC Available (whether in full or part)
                  </td>
                </tr>
                {(sec4?.available?.rows || []).map((row) => (
                  <tr key={row.code} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-bold text-text-muted pl-6">
                      {row.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-text">
                      {row.description}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-primary font-semibold">
                      {formatCurrency(row.igst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cgst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.sgst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cess)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-text">
                      {formatCurrency(row.totalItc)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => openDrillDown(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-primary bg-primary-soft hover:bg-primary-soft border border-primary/25 transition-colors cursor-pointer"
                      >
                        <span>{row.voucherCount || 0}</span>
                        <FiExternalLink className="size-3" />
                      </button>
                    </td>
                  </tr>
                ))}
                {/* 4(A) Subtotal */}
                <tr className="bg-primary-soft font-bold border-t border-primary/25 dark:border-border text-primary">
                  <td className="py-2.5 px-4 font-mono">{sec4?.available?.total?.code || "4(A)"}</td>
                  <td className="py-2.5 px-4">{sec4?.available?.total?.description || "Subtotal (A)"}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.available?.total?.igst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.available?.total?.cgst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.available?.total?.sgst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.available?.total?.cess || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-black">{formatCurrency(sec4?.available?.total?.totalItc || 0)}</td>
                  <td></td>
                </tr>

                {/* 4(B) Header */}
                <tr className="bg-surface-alt/50 font-bold text-text">
                  <td colSpan={8} className="py-2.5 px-4 text-xs">
                    (B) ITC Reversed
                  </td>
                </tr>
                {(sec4?.reversed?.rows || []).map((row) => (
                  <tr key={row.code} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-bold text-text-muted pl-6">
                      {row.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-text">
                      {row.description}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-error font-semibold">
                      {formatCurrency(row.igst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cgst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.sgst)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-text">
                      {formatCurrency(row.cess)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-error">
                      {formatCurrency(row.totalItc)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => openDrillDown(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-error bg-error-soft hover:bg-error-soft border border-error/25 transition-colors cursor-pointer"
                      >
                        <span>{row.voucherCount || 0}</span>
                        <FiExternalLink className="size-3" />
                      </button>
                    </td>
                  </tr>
                ))}
                {/* 4(B) Subtotal */}
                <tr className="bg-error-soft font-bold border-t border-error/25 dark:border-border text-error">
                  <td className="py-2.5 px-4 font-mono">{sec4?.reversed?.total?.code || "4(B)"}</td>
                  <td className="py-2.5 px-4">{sec4?.reversed?.total?.description || "Subtotal (B)"}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.reversed?.total?.igst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.reversed?.total?.cgst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.reversed?.total?.sgst || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{formatCurrency(sec4?.reversed?.total?.cess || 0)}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-black">{formatCurrency(sec4?.reversed?.total?.totalItc || 0)}</td>
                  <td></td>
                </tr>

                {/* 4(C) NET ITC AVAILABLE */}
                <tr className="bg-primary-soft font-bold border-t-2 border-primary/25 text-primary">
                  <td className="py-3 px-4 font-mono text-sm">{sec4?.netItc?.code || "4(C)"}</td>
                  <td className="py-3 px-4 text-sm">{sec4?.netItc?.description || "(C) Net ITC Available (A) - (B)"}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec4?.netItc?.igst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec4?.netItc?.cgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec4?.netItc?.sgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(sec4?.netItc?.cess || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-black text-primary">
                    {formatCurrency(sec4?.netItc?.totalItc || 0)}
                  </td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ── TAX LIABILITY & STATUTORY UTILIZATION MATRIX ── */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden transition-colors">
          <div className="px-6 py-4 border-b border-border bg-surface-alt/50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text">
                5 / 6. Tax Liability and Set-Off Matrix
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Output liability offset with Net Eligible ITC following GST statutory utilization rules (Rule 88A)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-warning-soft text-warning border border-warning/25 font-mono">
              Cash Payable: {formatCurrency(taxLiab?.cashPayable?.total || 0)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-alt/80 text-text-muted border-b border-border font-bold">
                <tr>
                  <th className="py-3 px-4 min-w-[280px]">Description</th>
                  <th className="py-3 px-4 text-right font-mono">IGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">CGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">SGST/UTGST (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Cess (₹)</th>
                  <th className="py-3 px-4 text-right font-mono">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-border/60">
                {/* 1. Output Tax Liability */}
                <tr className="hover:bg-surface-hover/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-text">
                    Output Tax Liability (Section 3.1 a + b)
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-primary font-semibold">
                    {formatCurrency(taxLiab?.outputTax?.igst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.outputTax?.cgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.outputTax?.sgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.outputTax?.cess || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-text">
                    {formatCurrency(taxLiab?.outputTax?.total || 0)}
                  </td>
                </tr>

                {/* 2. RCM Liability */}
                <tr className="hover:bg-surface-hover/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-text">
                    + Inward Supplies Liable to Reverse Charge (RCM)
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-primary font-semibold">
                    {formatCurrency(taxLiab?.rcmTax?.igst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.rcmTax?.cgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.rcmTax?.sgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-text">
                    {formatCurrency(taxLiab?.rcmTax?.cess || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-text">
                    {formatCurrency(taxLiab?.rcmTax?.total || 0)}
                  </td>
                </tr>

                {/* 3. Total Gross Liability */}
                <tr className="bg-surface-alt/40 font-bold border-t border-border text-text">
                  <td className="py-3 px-4">Total Tax Liability (Gross)</td>
                  <td className="py-3 px-4 text-right font-mono text-primary">
                    {formatCurrency(taxLiab?.totalLiability?.igst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(taxLiab?.totalLiability?.cgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(taxLiab?.totalLiability?.sgst || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(taxLiab?.totalLiability?.cess || 0)}</td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-black">
                    {formatCurrency(taxLiab?.totalLiability?.total || 0)}
                  </td>
                </tr>

                {/* 4. Less: Paid Through ITC */}
                <tr className="hover:bg-surface-hover/60 transition-colors text-primary">
                  <td className="py-3 px-4 font-semibold">
                    - Less: Paid Through ITC (Rule 88A)
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">
                    {formatCurrency(taxLiab?.itcUtilized?.igst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">
                    {formatCurrency(taxLiab?.itcUtilized?.cgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">
                    {formatCurrency(taxLiab?.itcUtilized?.sgst || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">
                    {formatCurrency(taxLiab?.itcUtilized?.cess || 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold">
                    {formatCurrency(taxLiab?.itcUtilized?.total || 0)}
                  </td>
                </tr>

                {/* 5. Net Tax Payable in Cash */}
                <tr className="bg-warning-soft font-bold border-t-2 border-warning/25 text-warning">
                  <td className="py-3.5 px-4 text-sm">
                    = Net Tax Payable in Cash
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-primary font-black">
                    {formatCurrency(taxLiab?.cashPayable?.igst || 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-black">
                    {formatCurrency(taxLiab?.cashPayable?.cgst || 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-black">
                    {formatCurrency(taxLiab?.cashPayable?.sgst || 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-black">
                    {formatCurrency(taxLiab?.cashPayable?.cess || 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-base font-black text-warning">
                    {formatCurrency(taxLiab?.cashPayable?.total || 0)}
                  </td>
                </tr>

                {/* 6. Closing ITC Balance Carried Forward */}
                <tr className="bg-surface-alt/30 text-text-muted text-[11px]">
                  <td className="py-2.5 px-4 italic">
                    Closing ITC Balance (Carried Forward to Next Period)
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">
                    {formatCurrency(taxLiab?.closingItcBalance?.igst || 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">
                    {formatCurrency(taxLiab?.closingItcBalance?.cgst || 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">
                    {formatCurrency(taxLiab?.closingItcBalance?.sgst || 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">
                    {formatCurrency(taxLiab?.closingItcBalance?.cess || 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-text">
                    {formatCurrency(taxLiab?.closingItcBalance?.total || 0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ── RECONCILIATION SUMMARY ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Outward Tax Reconciliation */}
          <div className="bg-surface p-5 rounded-2xl border border-border shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-text">
                Outward Tax Reconciliation
              </span>
              {recon?.outward?.isMatched ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-success-soft text-success border border-success/25">
                  <FiCheckCircle className="size-3.5" /> Matched
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error-soft text-error border border-error/25">
                  <FiAlertCircle className="size-3.5" /> Difference
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-text-muted">GSTR-1 Outward Tax:</span>
                <span className="font-mono font-semibold text-text">
                  {formatCurrency(recon?.outward?.gstr1TotalTax || 0)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-text-muted">GSTR-3B Outward Tax:</span>
                <span className="font-mono font-semibold text-text">
                  {formatCurrency(recon?.outward?.gstr3bTotalTax || 0)}
                </span>
              </div>
              <div className="flex justify-between py-1 pt-2 font-bold">
                <span className="text-text">Variance / Difference:</span>
                <span className={`font-mono ${recon?.outward?.isMatched ? "text-success" : "text-error font-bold"}`}>
                  {formatCurrency(recon?.outward?.difference || 0)}
                </span>
              </div>
            </div>
          </div>

          {/* ITC Reconciliation */}
          <div className="bg-surface p-5 rounded-2xl border border-border shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-text">
                Purchase ITC Reconciliation
              </span>
              {recon?.itc?.isMatched ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-success-soft text-success border border-success/25">
                  <FiCheckCircle className="size-3.5" /> Matched
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error-soft text-error border border-error/25">
                  <FiAlertCircle className="size-3.5" /> Difference
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-text-muted">GSTR-2 Purchase ITC:</span>
                <span className="font-mono font-semibold text-text">
                  {formatCurrency(recon?.itc?.gstr2TotalItc || 0)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span className="text-text-muted">GSTR-3B Net ITC:</span>
                <span className="font-mono font-semibold text-text">
                  {formatCurrency(recon?.itc?.gstr3bNetItc || 0)}
                </span>
              </div>
              <div className="flex justify-between py-1 pt-2 font-bold">
                <span className="text-text">Variance / Difference:</span>
                <span className={`font-mono ${recon?.itc?.isMatched ? "text-success" : "text-error font-bold"}`}>
                  {formatCurrency(recon?.itc?.difference || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Drill-Down Voucher Inspection Modal */}
      <Gstr3bDrillDownModal
        isOpen={isDrillDownOpen}
        onClose={closeDrillDown}
        data={drillDownData}
      />
    </div>
  );
};

export default Gstr3bDesktopPage;
