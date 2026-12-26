import React, { useEffect, useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { UIModal, UIButton, UIInput, UISelect, UICheckbox } from "@/components/ui";
import {
  EXPENSE_STATUS_OPTIONS,
  EXPENSE_PAYMENT_STATUS_OPTIONS,
  EXPENSE_SOURCE_FILTER_OPTIONS,
  EXPENSE_MODE_FILTER_OPTIONS,
} from "../constants/expense.constant";

export const ExpenseFilterModal = ({
  isOpen,
  onClose,
  filters = {},
  categories = [],
  onApply,
  onReset,
}) => {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    if (isOpen) setDraft(filters);
  }, [isOpen, filters]);

  const categoryOptions = [
    { value: "all", label: "All Categories" },
    ...categories
      .filter(
        (c) =>
          c.categoryKind !== "SALARY" &&
          String(c.categoryCode || "").toUpperCase() !== "STAFF_SALARY"
      )
      .map((c) => ({ value: c._id, label: c.categoryName })),
  ];

  const set = (k, v) => setDraft((prev) => ({ ...prev, [k]: v }));

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title="Filter Expenses"
      subtitle="Narrow expenses by date range, category, payment source, or GST eligibility"
      size="lg"
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UIInput
            type="date"
            label="From Date"
            value={draft.startDate || ""}
            onChange={(e) => set("startDate", e.target.value)}
          />
          <UIInput
            type="date"
            label="To Date"
            value={draft.endDate || ""}
            onChange={(e) => set("endDate", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UISelect
            label="Category"
            value={draft.categoryId || "all"}
            onChange={(v) => set("categoryId", v)}
            options={categoryOptions}
          />
          <UISelect
            label="Status"
            value={draft.status || "all"}
            onChange={(v) => set("status", v)}
            options={EXPENSE_STATUS_OPTIONS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <UISelect
            label="Payment Status"
            value={draft.paymentStatus || "all"}
            onChange={(v) => set("paymentStatus", v)}
            options={EXPENSE_PAYMENT_STATUS_OPTIONS}
          />
          <UISelect
            label="Payment Source"
            value={draft.sourceType || "all"}
            onChange={(v) => set("sourceType", v)}
            options={EXPENSE_SOURCE_FILTER_OPTIONS}
          />
          <UISelect
            label="Payment Mode"
            value={draft.paymentMode || "all"}
            onChange={(v) => set("paymentMode", v)}
            options={EXPENSE_MODE_FILTER_OPTIONS}
          />
        </div>

        <UICheckbox
          checked={draft.gstOnly === true || draft.gstOnly === "true"}
          onChange={(e) => set("gstOnly", Boolean(e.target?.checked ?? e))}
          label="Show GST-applicable expenses only"
        />

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <UIButton
            type="button"
            variant="ghost"
            startIcon={<RotateCcw className="size-3.5" />}
            onClick={() => {
              onReset?.();
              onClose();
            }}
          >
            Reset All
          </UIButton>
          <div className="flex items-center gap-2">
            <UIButton type="button" variant="outline" onClick={onClose}>
              Cancel
            </UIButton>
            <UIButton
              type="button"
              startIcon={<Filter className="size-3.5" />}
              onClick={() => {
                onApply?.(draft);
                onClose();
              }}
            >
              Apply Filters
            </UIButton>
          </div>
        </div>
      </div>
    </UIModal>
  );
};

export default ExpenseFilterModal;
