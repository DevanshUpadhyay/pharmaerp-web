import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, Lock, AlertCircle } from "lucide-react";
import { UIButton, UIInput, UISelect, UISwitch, uiToast } from "@/components/ui";
import { ROUTES } from "@/constants";
import { formatCurrency } from "@/utils";
import useExpenses from "../hooks/useExpenses";
import { EXPENSE_GST_RATES, round2 } from "../constants/expense.constant";

export const EditExpensePage = () => {
  const { expenseId } = useParams();
  const navigate = useNavigate();
  const {
    currentExpense,
    categories,
    isLoadingDetail,
    isMutating,
    loadExpenseById,
    loadCategories,
    updateExpense,
  } = useExpenses();

  const [form, setForm] = useState(null);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    loadExpenseById(expenseId);
    loadCategories({ all: true, includeStats: false });
  }, [expenseId, loadExpenseById, loadCategories]);

  useEffect(() => {
    if (!currentExpense || String(currentExpense._id) !== String(expenseId)) return;
    setForm({
      title: currentExpense.title || "",
      expenseDate: currentExpense.istDate || String(currentExpense.expenseDate || "").slice(0, 10),
      categoryId: currentExpense.categoryId?._id || currentExpense.categoryId || "",
      payeeName: currentExpense.payeeName || "",
      payeePhone: currentExpense.payeePhone || "",
      payeeGstin: currentExpense.payeeGstin || "",
      billReferenceNumber: currentExpense.billReferenceNumber || "",
      forMonth: currentExpense.periodMeta?.forMonth || "",
      notes: currentExpense.notes || "",
      baseAmount: String(currentExpense.baseAmount || ""),
      isGstApplied: Boolean(currentExpense.isGstApplied),
      gstInclusive: Boolean(currentExpense.gstInclusive),
      gstRate: Number(currentExpense.gstRate || 0),
      isInterState: Boolean(currentExpense.isInterState),
      roundOffAmount: String(currentExpense.roundOffAmount || 0),
    });
  }, [currentExpense, expenseId]);

  if (isLoadingDetail || !form || !currentExpense) {
    return (
      <div className="p-6 text-center text-xs text-text-muted">Loading expense voucher...</div>
    );
  }

  const isDraft = currentExpense.status === "DRAFT";
  const isCancelled = currentExpense.status === "CANCELLED";
  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (form.title.trim().length < 2) {
      setLocalError("Expense title must be at least 2 characters.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      payeeName: form.payeeName.trim(),
      payeePhone: form.payeePhone.trim(),
      payeeGstin: form.payeeGstin.trim().toUpperCase(),
      billReferenceNumber: form.billReferenceNumber.trim(),
      notes: form.notes.trim(),
      periodMeta: form.forMonth ? { forMonth: form.forMonth } : {},
    };

    if (isDraft) {
      payload.expenseDate = form.expenseDate;
      payload.categoryId = form.categoryId;
      payload.baseAmount = round2(form.baseAmount);
      payload.isGstApplied = form.isGstApplied;
      payload.gstInclusive = form.gstInclusive;
      payload.gstRate = form.isGstApplied ? Number(form.gstRate) : 0;
      payload.isInterState = form.isInterState;
      payload.roundOffAmount = round2(form.roundOffAmount);
    }

    try {
      await updateExpense(expenseId, payload);
      uiToast.success("Expense Updated", `${currentExpense.expenseNumber} saved.`);
      navigate(ROUTES.EXPENSE_DETAILS(expenseId));
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Failed to update expense.");
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 pb-10 space-y-4 text-text">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <UIButton
            type="button"
            variant="outline"
            size="sm"
            startIcon={<ArrowLeft className="size-4" />}
            onClick={() => navigate(ROUTES.EXPENSE_DETAILS(expenseId))}
          >
            Back
          </UIButton>
          <div>
            <h2 className="text-base font-bold text-text leading-tight">
              Edit {currentExpense.expenseNumber}
            </h2>
            <p className="text-xs text-text-muted">
              {isDraft ? "Draft voucher — all fields editable" : "Posted voucher — metadata edits only"}
            </p>
          </div>
        </div>
      </div>

      {!isDraft && (
        <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-xs text-warning flex items-start gap-2">
          <Lock className="size-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Financial Fields Locked ({currentExpense.status})</div>
            <div className="mt-0.5">
              Amounts ({formatCurrency(currentExpense.totalAmount)}), dates, and ledger accounts are
              locked to protect General Ledger integrity. To change financial figures, cancel and
              recreate the expense.
            </div>
          </div>
        </div>
      )}

      {localError && (
        <div className="rounded-xl border border-error/30 bg-error-soft p-3 text-xs text-error flex items-start gap-2">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span>{localError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-border rounded-xl p-4 sm:p-5 space-y-4 shadow-2xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UIInput
            label="Expense Title *"
            value={form.title}
            disabled={isCancelled}
            onChange={(e) => set("title", e.target.value)}
            required
          />
          <UIInput
            label="Bill / Invoice Reference #"
            value={form.billReferenceNumber}
            disabled={isCancelled}
            onChange={(e) => set("billReferenceNumber", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <UIInput
            label="Payee / Vendor"
            value={form.payeeName}
            disabled={isCancelled}
            onChange={(e) => set("payeeName", e.target.value)}
          />
          <UIInput
            label="Payee Phone"
            value={form.payeePhone}
            disabled={isCancelled}
            onChange={(e) => set("payeePhone", e.target.value)}
          />
          <UIInput
            label="Payee GSTIN"
            value={form.payeeGstin}
            disabled={isCancelled}
            onChange={(e) => set("payeeGstin", e.target.value.toUpperCase())}
          />
        </div>

        {isDraft && (
          <div className="space-y-3 pt-2 border-t border-border">
            <div className="text-xs font-bold text-text">Draft Financial Fields</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <UISelect
                label="Category"
                value={form.categoryId}
                onChange={(v) => set("categoryId", v)}
                isSearchable
                options={categories
                  .filter(
                    (c) =>
                      (c.categoryKind !== "SALARY" &&
                        String(c.categoryCode || "").toUpperCase() !== "STAFF_SALARY") ||
                      String(c._id) === String(form.categoryId)
                  )
                  .map((c) => ({ value: c._id, label: c.categoryName }))}
              />
              <UIInput
                type="date"
                label="Expense Date"
                value={form.expenseDate}
                onChange={(e) => set("expenseDate", e.target.value)}
              />
              <UIInput
                type="number"
                step="0.01"
                label="Base Amount (₹)"
                value={form.baseAmount}
                onChange={(e) => set("baseAmount", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                <span>Apply GST</span>
                <UISwitch
                  checked={form.isGstApplied}
                  onChange={(c) => set("isGstApplied", Boolean(c))}
                />
              </div>
              {form.isGstApplied && (
                <>
                  <UISelect
                    value={String(form.gstRate)}
                    onChange={(v) => set("gstRate", Number(v))}
                    options={EXPENSE_GST_RATES.map((r) => ({ value: String(r), label: `${r}% GST` }))}
                  />
                  <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                    <span>Inclusive</span>
                    <UISwitch
                      checked={form.gstInclusive}
                      onChange={(c) => set("gstInclusive", Boolean(c))}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                    <span>IGST</span>
                    <UISwitch
                      checked={form.isInterState}
                      onChange={(c) => set("isInterState", Boolean(c))}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-semibold text-text">Notes / Narration</label>
          <textarea
            rows={3}
            disabled={isCancelled}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton
            type="button"
            variant="outline"
            onClick={() => navigate(ROUTES.EXPENSE_DETAILS(expenseId))}
          >
            Cancel
          </UIButton>
          {!isCancelled && (
            <UIButton
              type="submit"
              isLoading={isMutating}
              loadingText="Saving..."
              startIcon={<Save className="size-4" />}
            >
              Save Changes
            </UIButton>
          )}
        </div>
      </form>
    </div>
  );
};

export default EditExpensePage;
