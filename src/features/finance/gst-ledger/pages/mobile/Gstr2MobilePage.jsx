import React, { useState } from "react";
import { Link } from "react-router-dom";
import AppMobileHeader from "@/layouts/app/mobile/AppMobileHeader";
import { ROUTES } from "@/constants";
import { useGstLedger } from "../../hooks/useGstLedger";
import { UIInfiniteScroll } from "@/components/ui";
import useEscapeOverlay from "@/hooks/useEscapeOverlay";
import {
  FiSearch,
  FiFilter,
  FiDownload,
  FiPlus,
  FiFileText,
  FiX,
} from "react-icons/fi";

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

const Gstr2MobilePage = () => {
  const {
    entries,
    total,
    loading,
    isLoadingMore,
    hasMore,
    loadMore,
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

  const [showFilters, setShowFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEscapeOverlay({
    isOpen: Boolean(isModalOpen),
    enabled: !submitting,
    onClose: () => setIsModalOpen(false),
  });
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
    <div className="flex flex-col h-full bg-surface-alt dark:bg-bg transition-colors">
      <AppMobileHeader title="GSTR-2 (Inward Supplies)" />

      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {/* Mobile GST Navigation Tabs */}
        <div className="flex rounded-xl bg-surface-alt p-1 gap-1">
          <Link
            to={ROUTES.GSTR1}
            className="flex-1 py-1.5 text-center text-xs font-medium rounded-lg text-text-muted hover:text-text"
          >
            GSTR-1
          </Link>
          <Link
            to={ROUTES.GSTR2}
            className="flex-1 py-1.5 text-center text-xs font-bold rounded-lg bg-surface text-text shadow-xs"
          >
            GSTR-2
          </Link>
          <Link
            to={ROUTES.GSTR3B}
            className="flex-1 py-1.5 text-center text-xs font-medium rounded-lg text-text-muted hover:text-text"
          >
            GSTR-3B
          </Link>
        </div>

        {/* KPI Summary Cards Scrollable */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs min-w-[120px] flex-1 transition-colors">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block">
              Purchases
            </span>
            <span className="text-base font-bold text-text mt-0.5 block">
              {stats.count}
            </span>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs min-w-[130px] flex-1 transition-colors">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block">
              Taxable Amount
            </span>
            <span className="text-sm font-bold text-text mt-0.5 block">
              {formatCurrency(stats.totalTaxable)}
            </span>
          </div>

          <div className="bg-surface px-3 py-2 rounded-lg border border-border shadow-xs min-w-[120px] flex-1 transition-colors">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block">
              Total GST (ITC)
            </span>
            <span className="text-sm font-bold text-warning mt-0.5 block">
              {formatCurrency(stats.totalGst)}
            </span>
          </div>
        </div>

        {/* Action & Search Bar */}
        <div className="bg-surface p-3 rounded-xl border border-border shadow-xs flex items-center gap-2 transition-colors">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted w-4 h-4" />
            <input
              type="text"
              placeholder="Search voucher #..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-surface-alt border border-border rounded-lg text-xs text-text placeholder:text-text-muted/60 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="p-2 bg-primary text-primary-contrast rounded-lg text-xs font-medium flex items-center gap-1 shadow-xs"
          >
            <FiPlus className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-2 rounded-lg border text-xs flex items-center gap-1 transition ${
              showFilters || filters.startDate || filters.endDate
                ? "bg-primary-soft text-primary border-primary/25 font-semibold"
                : "bg-surface text-text-muted border-border"
            }`}
          >
            <FiFilter className="w-4 h-4" />
          </button>

          <button
            onClick={exportToCsv}
            disabled={!entries.length}
            className="p-2 bg-surface text-text-muted border border-border rounded-lg text-xs font-medium disabled:opacity-50"
          >
            <FiDownload className="w-4 h-4" />
          </button>
        </div>

        {/* Collapsible Filters */}
        {showFilters && (
          <div className="bg-surface p-4 rounded-xl border border-border shadow-xs space-y-3 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text">Filter by Date</span>
              <button
                onClick={() => setShowFilters(false)}
                className="text-text-muted hover:text-text-muted dark:hover:text-text"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-text-muted font-medium block mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange("startDate", e.target.value)}
                  className="w-full p-2 bg-surface-alt border border-border rounded-lg text-xs text-text"
                />
              </div>
              <div>
                <label className="text-[10px] text-text-muted font-medium block mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange("endDate", e.target.value)}
                  className="w-full p-2 bg-surface-alt border border-border rounded-lg text-xs text-text"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-text-muted font-medium block mb-1">
                Branch
              </label>
              <select
                value={filters.branchId || "all"}
                onChange={(e) => handleFilterChange("branchId", e.target.value)}
                className="w-full p-2 bg-surface-alt border border-border rounded-lg text-xs text-text"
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
                className="w-full py-1.5 text-xs text-text-muted bg-surface-alt hover:bg-surface-hover rounded-lg font-medium transition"
              >
                Reset All Filters
              </button>
            )}
          </div>
        )}

        {/* Entry List Cards */}
        <div className="space-y-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-surface p-4 rounded-xl border border-border shadow-xs animate-pulse space-y-3"
              >
                <div className="h-4 bg-surface-alt rounded w-1/3"></div>
                <div className="h-4 bg-surface-alt rounded w-2/3"></div>
                <div className="h-6 bg-surface-alt rounded w-1/2"></div>
              </div>
            ))
          ) : entries.length > 0 ? (
            entries.map((entry) => (
              <div
                key={entry._id}
                className="bg-surface p-4 rounded-xl border border-border shadow-xs space-y-3 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-primary-soft text-primary border border-primary/25">
                    {entry.voucherNumber}
                  </span>
                  <div className="flex items-center gap-2">
                    {entry.branchId?.name && (
                      <span className="text-[10px] bg-surface-alt text-text-muted px-1.5 py-0.5 rounded border border-border/60 dark:border-border/60">
                        {entry.branchId.name}
                      </span>
                    )}
                    <span className="text-xs text-text-muted font-medium">
                      {formatDate(entry.voucherDate)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-border/60">
                  <div>
                    <span className="text-text-muted block text-[10px]">Taxable Amount</span>
                    <span className="font-semibold text-text">
                      {formatCurrency(entry.taxableAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block text-[10px]">Input CGST / SGST</span>
                    <span className="font-semibold text-text-muted">
                      {formatCurrency(entry.cgst)} / {formatCurrency(entry.sgst)}
                    </span>
                  </div>
                  {entry.igst > 0 && (
                    <div>
                      <span className="text-text-muted block text-[10px]">Input IGST</span>
                      <span className="font-semibold text-primary">
                        {formatCurrency(entry.igst)}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-text-muted block text-[10px]">Total Amount</span>
                    <span className="font-bold text-text">
                      {formatCurrency(entry.totalAmount)}
                    </span>
                  </div>
                </div>

                {entry.narration && (
                  <p className="text-xs text-text-muted bg-surface-alt p-2 rounded-lg italic">
                    {entry.narration}
                  </p>
                )}
              </div>
            ))
          ) : (
            <div className="bg-surface p-8 rounded-xl border border-border text-center text-text-muted space-y-2">
              <FiFileText className="w-8 h-8 text-text-muted/40 mx-auto" />
              <p className="text-sm font-medium text-text">No GSTR-2 records</p>
              <p className="text-xs text-text-muted">
                Tap "+" to record inward purchase transactions.
              </p>
            </div>
          )}
        </div>

        {/* Mobile Infinite Scroll */}
        {!loading && entries.length > 0 && (
          <UIInfiniteScroll
            onLoadMore={loadMore}
            hasMore={hasMore}
            isLoading={isLoadingMore}
            rootMargin="40px"
            endMessage={
              !hasMore && entries.length > 0 ? (
                <span className="font-mono text-[11px] text-text-muted select-none">
                  ✓ All {total} records loaded
                </span>
              ) : null
            }
          />
        )}

        {/* Mobile Record Count Summary */}
        {entries.length > 0 && (
          <div className="bg-surface p-3 rounded-xl border border-border shadow-xs flex items-center justify-between text-xs text-text-muted transition-colors">
            <span>
              Loaded <span className="font-semibold text-text">{entries.length}</span> of{" "}
              <span className="font-semibold text-text">{total}</span> records
            </span>
            <span className="text-xs font-semibold text-primary">
              {formatCurrency(stats.totalAmount)}
            </span>
          </div>
        )}
      </div>

      {/* New GSTR-2 Mobile Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-surface rounded-t-2xl sm:rounded-2xl shadow-xl border border-border w-full max-w-lg overflow-hidden animate-in slide-in-from-bottom-5 duration-150">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-bold text-text">New GSTR-2 Entry</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-text-muted hover:text-text-muted dark:hover:text-text p-1"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              {formError && (
                <div className="p-2.5 bg-error-soft dark:bg-error-soft border border-error/25 dark:border-error/30 rounded-lg text-xs text-error dark:text-error">
                  {formError}
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-text-muted block mb-1">
                  Voucher / Bill Number *
                </label>
                <input
                  type="text"
                  name="voucherNumber"
                  required
                  placeholder="e.g. PB-2026-001"
                  value={formData.voucherNumber}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text-muted block mb-1">
                  Voucher Date *
                </label>
                <input
                  type="date"
                  name="voucherDate"
                  required
                  value={formData.voucherDate}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text-muted block mb-1">
                  Branch
                </label>
                <select
                  name="branchId"
                  value={formData.branchId}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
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
                <label className="text-[11px] font-semibold text-text-muted block mb-1">
                  Taxable Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="taxableAmount"
                  placeholder="0.00"
                  value={formData.taxableAmount}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-text-muted block mb-1">
                    Input CGST
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="cgst"
                    placeholder="0.00"
                    value={formData.cgst}
                    onChange={handleFormChange}
                    className="w-full px-2 py-1.5 bg-surface-alt border border-border rounded-lg text-xs text-text"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-text-muted block mb-1">
                    Input SGST
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="sgst"
                    placeholder="0.00"
                    value={formData.sgst}
                    onChange={handleFormChange}
                    className="w-full px-2 py-1.5 bg-surface-alt border border-border rounded-lg text-xs text-text"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-text-muted block mb-1">
                    Input IGST
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    name="igst"
                    placeholder="0.00"
                    value={formData.igst}
                    onChange={handleFormChange}
                    className="w-full px-2 py-1.5 bg-surface-alt border border-border rounded-lg text-xs text-text"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text-muted block mb-1">
                  Narration
                </label>
                <input
                  type="text"
                  name="narration"
                  placeholder="Optional details..."
                  value={formData.narration}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 bg-surface-alt border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-2 text-xs font-semibold text-text-muted bg-surface-alt hover:bg-surface-hover rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-primary-contrast bg-primary hover:bg-primary-hover rounded-lg disabled:opacity-50 transition"
                >
                  {submitting ? "Saving..." : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Gstr2MobilePage;
