import React, { useState, useEffect } from "react";
import { RotateCcw, Filter } from "lucide-react";
import { UIModal, UIButton, UISelect } from "@/components/ui";
import {
  EMPLOYEE_STATUS_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYEE_DESIGNATION_OPTIONS,
  ERP_LINK_FILTER_OPTIONS,
  EMPLOYEE_SORT_OPTIONS,
} from "../constants/employee.constant";

export const EmployeeFilterModal = ({ isOpen, onClose, filters = {}, onApply, onReset }) => {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    if (isOpen) {
      setDraft({
        status: filters.status || "all",
        employmentType: filters.employmentType || "all",
        designation: filters.designation || "all",
        hasErpAccess: filters.hasErpAccess || "all",
        sort: filters.sort || "recent",
      });
    }
  }, [isOpen, filters]);

  const handleApply = () => {
    onApply?.(draft);
    onClose?.();
  };

  const handleReset = () => {
    onReset?.();
    onClose?.();
  };

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Filter Employees"
      description="Narrow branch staff directory by designation, employment type, ERP login access, or status."
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <UIButton variant="ghost" onClick={handleReset} startIcon={<RotateCcw className="size-3.5" />}>
            Reset Filters
          </UIButton>
          <div className="flex items-center gap-2">
            <UIButton variant="outline" onClick={onClose}>
              Cancel
            </UIButton>
            <UIButton variant="primary" onClick={handleApply} startIcon={<Filter className="size-3.5" />}>
              Apply Filters
            </UIButton>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 py-1 sm:grid-cols-2">
        <UISelect
          label="Designation / Role"
          value={draft.designation || "all"}
          onChange={(val) => setDraft((prev) => ({ ...prev, designation: val }))}
          options={EMPLOYEE_DESIGNATION_OPTIONS}
        />

        <UISelect
          label="Employment Type"
          value={draft.employmentType || "all"}
          onChange={(val) => setDraft((prev) => ({ ...prev, employmentType: val }))}
          options={EMPLOYMENT_TYPE_OPTIONS}
        />

        <UISelect
          label="ERP Software Access"
          value={draft.hasErpAccess || "all"}
          onChange={(val) => setDraft((prev) => ({ ...prev, hasErpAccess: val }))}
          options={ERP_LINK_FILTER_OPTIONS}
        />

        <UISelect
          label="Employee Status"
          value={draft.status || "all"}
          onChange={(val) => setDraft((prev) => ({ ...prev, status: val }))}
          options={EMPLOYEE_STATUS_OPTIONS}
        />

        <div className="sm:col-span-2">
          <UISelect
            label="Sort Directory By"
            value={draft.sort || "recent"}
            onChange={(val) => setDraft((prev) => ({ ...prev, sort: val }))}
            options={EMPLOYEE_SORT_OPTIONS}
          />
        </div>
      </div>
    </UIModal>
  );
};

export default EmployeeFilterModal;
