import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import AppDesktopHeader from "@/layouts/app/desktop/AppDesktopHeader";
import { ROUTES } from "@/constants";
import { useGstLedger } from "../../hooks/useGstLedger";
import { UIInfiniteScroll, UITableScrollArea } from "@/components/ui";
import { useCompanyFilter } from "@/hooks";
import { CompanyFilterSelect } from "@/components/shared";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";
import {
  FiSearch,
  FiCalendar,
  FiDownload,
  FiRefreshCw,
  FiFileText,
  FiPlus,
  FiCheckCircle,
  FiX,
  FiLayers,
} from "react-icons/fi";
import { FaRupeeSign } from "react-icons/fa";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
};

const formatDate = (dateStr) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const Gstr2DesktopPage = () => {
  const tableContainerRef = useRef(null);
  const companyFilter = useCompanyFilter();
  const {
    entries,
    total,
    loading,
    isLoadingMore,
    hasMore,
    loadMore,
    handleTableScroll,
    error,
    filters,
    stats,
    branches = [],
    currentBranch,
    handleFilterChange,
    handleResetFilters,
    refetch,
    exportToCsv,
    createEntry,
  } = useGstLedger("GSTR-2");

  const [isModalOpen, setIsModalOpen] = useState(false);
  useEscapeOverlay({
    isOpen: isModalOpen,
    onClose: () => setIsModalOpen(false),
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formData, setFormData] = useState({
    voucherNumber: "",
    voucherDate: new Date().toISOString().slice(0, 10),
    branchId: currentBranch?._id || "",
    taxableAmount: "",
    cgst: "",
    sgst: "",
    igst: "",
    narration: "",
  });

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.voucherNumber.trim()) {
      setFormError("Voucher Number is required");
      return;
    }

    setSubmitting(true);
    const result = await createEntry({
      voucherNumber: formData.voucherNumber,
      voucherDate: formData.voucherDate,
      branchId: formData.branchId || undefined,
      taxableAmount: Number(formData.taxableAmount || 0),
      cgst: Number(formData.cgst || 0),
      sgst: Number(formData.sgst || 0),
      igst: Number(formData.igst || 0),
      narration: formData.narration,
    });

    setSubmitting(false);
    if (result.success) {
      setIsModalOpen(false);
      setFormData({
        voucherNumber: "",
        voucherDate: new Date().toISOString().slice(0, 10),
        branchId: currentBranch?._id || "",
        taxableAmount: "",
        cgst: "",
        sgst: "",
        igst: "",
        narration: "",
      });
    } else {
      setFormError(result.error);
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-alt dark:bg-bg overflow-y-auto transition-colors">
      <AppDesktopHeader
        title="GSTR-2 (Inward Supplies)"
        description="View your inward supplies, purchase transactions, input tax credits (ITC), and GSTR-2 reconciliation records."
      />

      <div className="p-6 space-y-6">
        {/* GST Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Link
            to={ROUTES.GSTR1}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 bg-surface text-text-muted hover:bg-surface-alt dark:hover:bg-surface-hover border border-border"
          >
            <FiFileText className="w-4 h-4" />
            GSTR-1 (Sales)
          </Link>
          <Link
            to={ROUTES.GSTR2}
            className="px-4 py-2 text-xs font-bold rounded-lg transition flex items-center gap-2 bg-primary text-primary-contrast shadow-xs"
          >
            <FiFileText className="w-4 h-4" />
            GSTR-2 (Purchases)
          </Link>
          <Link
            to={ROUTES.GSTR3B}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 bg-surface text-text-muted hover:bg-surface-alt dark:hover:bg-surface-hover border border-border"
          >
            <FiLayers className="w-4 h-4" />
            GSTR-3B (Summary Return)
          </Link>
        </div>

        {/* KPI Metrics Dashboard */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Total Purchases
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-lg font-bold text-text">{stats.count}</span>
              <span className="p-1 bg-primary-soft text-primary rounded">
                <FiFileText className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Taxable Amount
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-base font-bold text-text">
                {formatCurrency(stats.totalTaxable)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded">
                <FaRupeeSign className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Input CGST
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-base font-bold text-primary">
                {formatCurrency(stats.totalCgst)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded">
                <FaRupeeSign className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Input SGST
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-base font-bold text-primary">
                {formatCurrency(stats.totalSgst)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded">
                <FaRupeeSign className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Input IGST
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-base font-bold text-primary">
                {formatCurrency(stats.totalIgst)}
              </span>
              <span className="p-1 bg-primary-soft text-primary rounded">
                <FaRupeeSign className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-warning/25 bg-warning-soft shadow-xs flex flex-col justify-between transition-colors">
            <span className="text-[11px] font-semibold text-warning uppercase tracking-wider">
              Total Input GST (ITC)
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-base font-bold text-warning">
                {formatCurrency(stats.totalGst)}
              </span>
              <span className="p-1 bg-warning-soft text-warning rounded">
                <FaRupeeSign className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-surface p-4 rounded-xl border border-border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px]">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted w-4 h-4" />
              <input
                type="text"
                data-table-search="true"
                placeholder="Search voucher # or narration..."
                value={filters.search}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange("startDate", e.target.value)}
                className="pl-3 pr-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="text-text-muted text-xs font-medium">to</span>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange("endDate", e.target.value)}
                className="pl-3 pr-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Workspace Level Company Filter (Zero width/elements at Company level) */}
            <CompanyFilterSelect
              value={companyFilter?.selectedCompanyId || "all"}
              onChange={(val) => {
                companyFilter?.setSelectedCompanyId(val);
                handleFilterChange("companyId", val === "all" ? undefined : val);
              }}
              size="md"
              className="min-w-[180px]"
            />

            {/* Branch Filter Selector */}
            <div className="min-w-[180px]">
              <select
                value={filters.branchId || "all"}
                onChange={(e) => handleFilterChange("branchId", e.target.value)}
                className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
              >
                <option value="all">All Branches</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} {b._id === currentBranch?._id ? "(Current)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {(filters.search || filters.startDate || filters.endDate || (filters.branchId && filters.branchId !== currentBranch?._id)) && (
              <button
                onClick={handleResetFilters}
                className="px-3 py-2 text-xs font-medium text-text-muted hover:text-text bg-surface-alt hover:bg-surface-hover rounded-lg transition"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Link
              to={ROUTES.GSTR3B}
              className="px-3.5 py-2 text-xs font-semibold text-primary bg-primary-soft hover:bg-primary-soft border border-primary/25 rounded-lg transition flex items-center gap-1.5 shadow-xs"
            >
              <FiLayers className="w-4 h-4" />
              GSTR-3B Return
            </Link>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-primary-contrast bg-primary hover:bg-primary-hover rounded-lg transition flex items-center gap-1.5 shadow-xs"
            >
              <FiPlus className="w-4 h-4" />
              New GSTR-2 Record
            </button>

            <button
              onClick={refetch}
              disabled={loading}
              className="px-3 py-2 text-xs font-medium text-text-muted bg-surface border border-border rounded-lg hover:bg-surface-alt dark:hover:bg-surface-hover transition flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              onClick={exportToCsv}
              disabled={!entries.length}
              className="px-4 py-2 text-xs font-semibold text-text-muted bg-surface border border-border hover:bg-surface-alt dark:hover:bg-surface-hover rounded-lg transition flex items-center gap-1.5 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FiDownload className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col transition-colors relative">
          {/* Constrained-Height Scroll Container: limited to ~5 visible records */}
          <UITableScrollArea
            containerRef={tableContainerRef}
            onScroll={handleTableScroll}
            className="max-h-[280px] divide-y divide-border dark:divide-border/60"
          >
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-surface-alt shadow-xs">
                <tr className="border-b border-border text-xs font-semibold text-text-muted uppercase tracking-wider bg-surface-alt">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Voucher No</th>
                  <th className="py-3.5 px-4">Branch</th>
                  <th className="py-3.5 px-4 text-right">Taxable Amount</th>
                  <th className="py-3.5 px-4 text-right">Input CGST</th>
                  <th className="py-3.5 px-4 text-right">Input SGST</th>
                  <th className="py-3.5 px-4 text-right">Input IGST</th>
                  <th className="py-3.5 px-4 text-right">Total Amount</th>
                  <th className="py-3.5 px-4">Narration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-border/60 text-sm">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-20"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-28"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-20"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-20 ml-auto"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-16 ml-auto"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-16 ml-auto"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-16 ml-auto"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-24 ml-auto"></div></td>
                      <td className="py-4 px-4"><div className="h-4 bg-surface-alt rounded w-36"></div></td>
                    </tr>
                  ))
                ) : entries.length > 0 ? (
                  entries.map((entry) => (
                    <tr key={entry._id} className="hover:bg-surface-hover/70 transition-colors">
                      <td className="py-3.5 px-4 text-text-muted font-medium whitespace-nowrap">
                        {formatDate(entry.voucherDate)}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-text whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-primary-soft text-primary border border-primary/25">
                          {entry.voucherNumber}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-text-muted font-medium whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-surface-alt text-text-muted border border-border/60 dark:border-border/60">
                          {entry.branchId?.name || "-"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-text whitespace-nowrap">
                        {formatCurrency(entry.taxableAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-primary font-medium whitespace-nowrap">
                        {formatCurrency(entry.cgst)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-primary font-medium whitespace-nowrap">
                        {formatCurrency(entry.sgst)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-primary font-medium whitespace-nowrap">
                        {formatCurrency(entry.igst)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-text whitespace-nowrap">
                        {formatCurrency(entry.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-text-muted max-w-xs truncate">
                        {entry.narration || "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="9" className="py-12 text-center text-text-muted">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <FiFileText className="w-10 h-10 text-text-muted/40" />
                        <p className="text-base font-medium text-text-muted dark:text-text">
                          No GSTR-2 records found
                        </p>
                        <p className="text-xs text-text-muted">
                          Click "+ New GSTR-2 Record" to record inward purchase transactions.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Infinite Scroll Sentinel inside scroll container */}
            {!loading && entries.length > 0 && (
              <UIInfiniteScroll
                onLoadMore={loadMore}
                hasMore={hasMore}
                isLoading={isLoadingMore}
                rootRef={tableContainerRef}
                rootMargin="40px"
                endMessage={
                  !hasMore && entries.length > 0 ? (
                    <span className="font-mono text-[11px] text-text-muted select-none">
                      ✓ All {total} matching GSTR-2 records loaded
                    </span>
                  ) : null
                }
              />
            )}
          </UITableScrollArea>

          {/* Records Summary Footer */}
          <div className="px-4 py-3 bg-surface-alt border-t border-border flex items-center justify-between transition-colors">
            <span className="text-xs text-text-muted">
              Loaded <span className="font-semibold text-text">{entries.length}</span> of{" "}
              <span className="font-semibold text-text">{total}</span> records
            </span>
            <span className="text-xs font-medium text-text-muted">
              Total Inward Value:{" "}
              <span className="font-semibold text-text">{formatCurrency(stats.totalAmount)}</span>
            </span>
          </div>
        </div>
      </div>

      {/* New GSTR-2 Entry Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h3 className="text-base font-bold text-text">Create New GSTR-2 Entry</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-text-muted hover:text-text-muted dark:hover:text-text p-1 rounded-lg hover:bg-surface-alt dark:hover:bg-surface-hover transition"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 bg-error-soft dark:bg-error-soft border border-error/25 dark:border-error/30 rounded-lg text-xs text-error dark:text-error">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-text-muted block mb-1">
                    Voucher / Bill Number *
                  </label>
                  <input
                    type="text"
                    name="voucherNumber"
                    required
                    placeholder="e.g. PB-2026-001"
                    value={formData.voucherNumber}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-text-muted block mb-1">
                    Voucher Date *
                  </label>
                  <input
                    type="date"
                    name="voucherDate"
                    required
                    value={formData.voucherDate}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-text-muted block mb-1">
                  Branch
                </label>
                <select
                  name="branchId"
                  value={formData.branchId}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                >
                  <option value="">No Branch / Global</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} {b._id === currentBranch?._id ? "(Current)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-text-muted block mb-1">
                  Taxable Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="taxableAmount"
                  placeholder="0.00"
                  value={formData.taxableAmount}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-text-muted block mb-1">
                    Input CGST (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="cgst"
                    placeholder="0.00"
                    value={formData.cgst}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-text-muted block mb-1">
                    Input SGST (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="sgst"
                    placeholder="0.00"
                    value={formData.sgst}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-text-muted block mb-1">
                    Input IGST (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="igst"
                    placeholder="0.00"
                    value={formData.igst}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-text-muted block mb-1">
                  Narration / Notes
                </label>
                <input
                  type="text"
                  name="narration"
                  placeholder="Optional supplier or bill info..."
                  value={formData.narration}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition"
                />
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-text-muted hover:text-text bg-surface-alt hover:bg-surface-hover rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-primary-contrast bg-primary hover:bg-primary-hover rounded-lg transition disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save GSTR-2 Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Gstr2DesktopPage;
