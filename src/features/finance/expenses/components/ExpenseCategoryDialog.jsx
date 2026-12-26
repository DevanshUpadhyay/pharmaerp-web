import React, { useEffect, useState } from "react";
import { AlertCircle, Save } from "lucide-react";
import { UIModal, UIButton, UIInput, UISelect, UICheckbox, uiToast } from "@/components/ui";
import {
  EXPENSE_CATEGORY_FORM_KIND_OPTIONS,
  EXPENSE_ICON_OPTIONS,
  EXPENSE_MODE_FILTER_OPTIONS,
} from "../constants/expense.constant";
import useExpenses from "../hooks/useExpenses";

const DEFAULT_MODE_OPTIONS = [
  { value: "", label: "No Default Mode" },
  ...EXPENSE_MODE_FILTER_OPTIONS.filter((o) => o.value !== "all"),
];

export const ExpenseCategoryDialog = ({ isOpen, onClose, category = null, onSuccess }) => {
  const isEdit = Boolean(category?._id);
  const { createCategory, updateCategory, isMutating } = useExpenses();

  const [form, setForm] = useState({
    categoryCode: "",
    categoryName: "",
    categoryKind: "GENERAL",
    defaultPaymentMode: "",
    iconKey: "receipt",
    description: "",
    isGstEligible: false,
    requiresPayee: false,
    isStoreAllowed: true,
    sortOrder: 100,
    status: "active",
  });
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setLocalError("");
    if (category) {
      setForm({
        categoryCode: category.categoryCode || "",
        categoryName: category.categoryName || "",
        categoryKind: category.categoryKind || "GENERAL",
        defaultPaymentMode: category.defaultPaymentMode || "",
        iconKey: category.iconKey || "receipt",
        description: category.description || "",
        isGstEligible: Boolean(category.isGstEligible),
        requiresPayee: Boolean(category.requiresPayee),
        isStoreAllowed: category.isStoreAllowed !== false,
        sortOrder: category.sortOrder ?? 100,
        status: category.status || "active",
      });
    } else {
      setForm({
        categoryCode: "",
        categoryName: "",
        categoryKind: "GENERAL",
        defaultPaymentMode: "",
        iconKey: "receipt",
        description: "",
        isGstEligible: false,
        requiresPayee: false,
        isStoreAllowed: true,
        sortOrder: 100,
        status: "active",
      });
    }
  }, [isOpen, category]);

  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (!isEdit && form.categoryCode.trim().length < 2) {
      setLocalError("Category code must be at least 2 characters.");
      return;
    }
    if (form.categoryName.trim().length < 2) {
      setLocalError("Category name must be at least 2 characters.");
      return;
    }

    try {
      const result = isEdit
        ? await updateCategory(category._id, {
            categoryName: form.categoryName.trim(),
            categoryKind: form.categoryKind,
            defaultPaymentMode: form.defaultPaymentMode || null,
            iconKey: form.iconKey,
            description: form.description,
            isGstEligible: form.isGstEligible,
            requiresPayee: form.requiresPayee,
            isStoreAllowed: form.isStoreAllowed,
            sortOrder: Number(form.sortOrder) || 100,
            status: form.status,
          })
        : await createCategory({
            categoryCode: form.categoryCode.trim().toUpperCase(),
            categoryName: form.categoryName.trim(),
            categoryKind: form.categoryKind,
            defaultPaymentMode: form.defaultPaymentMode || null,
            iconKey: form.iconKey,
            description: form.description,
            isGstEligible: form.isGstEligible,
            requiresPayee: form.requiresPayee,
            isStoreAllowed: form.isStoreAllowed,
            sortOrder: Number(form.sortOrder) || 100,
          });
      uiToast.success(
        isEdit ? "Category Updated" : "Category Created",
        `${result?.categoryName || form.categoryName} saved.`
      );
      onSuccess?.(result);
      onClose();
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Failed to save category.");
    }
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Category — ${category.categoryName}` : "New Expense Category"}
      subtitle="Automatically links to an Operating Expense account in the General Ledger"
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {localError && (
          <div className="rounded-lg border border-error/30 bg-error-soft p-2.5 text-xs text-error flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UIInput
            label="Category Code"
            placeholder="e.g. GENERATOR_FUEL"
            value={form.categoryCode}
            disabled={isEdit}
            onChange={(e) => set("categoryCode", e.target.value.toUpperCase())}
            required
          />
          <UIInput
            label="Category Name"
            placeholder="e.g. Generator Diesel & Fuel"
            value={form.categoryName}
            onChange={(e) => set("categoryName", e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <UISelect
            label="Kind"
            value={form.categoryKind}
            onChange={(val) => set("categoryKind", val)}
            options={EXPENSE_CATEGORY_FORM_KIND_OPTIONS}
          />
          <UISelect
            label="Default Mode"
            value={form.defaultPaymentMode}
            onChange={(val) => set("defaultPaymentMode", val)}
            options={DEFAULT_MODE_OPTIONS}
          />
          <UISelect
            label="Icon"
            value={form.iconKey}
            onChange={(val) => set("iconKey", val)}
            options={EXPENSE_ICON_OPTIONS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UIInput
            label="Sort Order"
            type="number"
            min={0}
            value={form.sortOrder}
            onChange={(e) => set("sortOrder", e.target.value)}
          />
          {isEdit && (
            <UISelect
              label="Status"
              value={form.status}
              onChange={(val) => set("status", val)}
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          )}
        </div>

        <UIInput
          label="Description"
          placeholder="Short note describing when staff should pick this category..."
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
        />

        <div className="flex flex-wrap gap-5 pt-1">
          <UICheckbox
            checked={form.isStoreAllowed}
            onChange={(e) => set("isStoreAllowed", Boolean(e.target?.checked ?? e))}
            label="Available at Store Counter"
          />
          <UICheckbox
            checked={form.isGstEligible}
            onChange={(e) => set("isGstEligible", Boolean(e.target?.checked ?? e))}
            label="Input GST Eligible"
          />
          <UICheckbox
            checked={form.requiresPayee}
            onChange={(e) => set("requiresPayee", Boolean(e.target?.checked ?? e))}
            label="Requires Payee Name"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <UIButton type="button" variant="outline" onClick={onClose} disabled={isMutating}>
            Cancel
          </UIButton>
          <UIButton
            type="submit"
            isLoading={isMutating}
            loadingText="Saving..."
            startIcon={<Save className="size-4" />}
          >
            {isEdit ? "Update Category" : "Create Category"}
          </UIButton>
        </div>
      </form>
    </UIModal>
  );
};

export default ExpenseCategoryDialog;
