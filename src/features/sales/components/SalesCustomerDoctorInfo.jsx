// src/features/sales/components/SalesCustomerDoctorInfo.jsx
// Phase 2: Compact horizontal POS strip — customer & doctor search bar integration.

import React, { useRef } from "react";
import { Calendar } from "lucide-react";
import { formatISTDate, getTodayISTString } from "@/utils";
import { B2cCustomerSearchBar } from "@/features/parties/customers/components/B2cCustomerSearchBar";
import { DoctorSearchBar } from "@/features/doctors/components/DoctorSearchBar";

export const SalesCustomerDoctorInfo = ({
  customerSearchBarRef,
  selectedCustomer,
  walkInCustomer,
  onSelectCustomer,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  selectedDoctor,
  onSelectDoctor,
  doctorName,
  onChangeDoctorName,
  saleDate,
  onAddNewCustomer,
  onAddNewDoctor,
}) => {
  const internalRef = useRef(null);
  const activeRef = customerSearchBarRef || internalRef;

  return (
    <div className="flex items-end gap-3 flex-wrap">
      {/* 1. Patient / Customer Name (search) */}
      <div className="flex-1 min-w-[220px] space-y-0.5">
        <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">
          Patient / Customer
        </span>
        <B2cCustomerSearchBar
          ref={activeRef}
          value={customerName}
          selectedCustomer={selectedCustomer}
          walkInCustomer={walkInCustomer}
          onSelectCustomer={(cust) => {
            onSelectCustomer(cust);
            if (cust?.name) onChangeCustomerName(cust.name);
            else onChangeCustomerName("");
            if (cust?.phone || cust?.mobile) onChangeCustomerPhone(cust.phone || cust.mobile);
            else onChangeCustomerPhone("");
          }}
          onInputChange={(val) => {
            if (selectedCustomer) onSelectCustomer(null);
            onChangeCustomerName(val);
          }}
          showAddNewAction={true}
          onAddNewCustomer={onAddNewCustomer}
          placeholder="Search customer or select Walk-in..."
          size="sm"
        />
      </div>

      {/* 2. Doctor Name (debounced search with quick create - now flex-1 min-w-[220px]) */}
      <div className="flex-1 min-w-[220px] space-y-0.5">
        <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
          Prescribing Doctor
        </span>
        <DoctorSearchBar
          value={doctorName}
          selectedDoctor={selectedDoctor}
          onSelectDoctor={(doc) => {
            if (onSelectDoctor) onSelectDoctor(doc);
            if (doc?.name) onChangeDoctorName(doc.name);
          }}
          onInputChange={(val) => {
            if (selectedDoctor && onSelectDoctor) onSelectDoctor(null);
            onChangeDoctorName(val);
          }}
          showAddNewAction={true}
          onAddNewDoctor={onAddNewDoctor}
          placeholder="Search Dr. or add new..."
          size="sm"
        />
      </div>

      {/* 3. Sale Date (Real IST Date) */}
      <div className="w-[140px] shrink-0 space-y-0.5">
        <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
          Date (IST)
        </span>
        <div
          className="w-full h-[34px] rounded-lg border border-border px-2.5 text-[12px] font-medium bg-surface-alt text-text flex items-center gap-1.5 select-none"
          title={`Indian Standard Time (${saleDate || getTodayISTString()})`}
        >
          <Calendar className="size-3.5 text-primary shrink-0" />
          <span className="truncate">{formatISTDate(saleDate || getTodayISTString())}</span>
        </div>
      </div>
    </div>
  );
};

export default SalesCustomerDoctorInfo;
