// src/components/common/GroupByDropdown.jsx

import { UISelect } from "@/components/ui";
import { GROUP_BY_OPTIONS } from "./groupInventoryItems";

/**
 * Reusable Group By Dropdown
 */
export const GroupByDropdown = ({
  value = "none",
  onChange,
  options = GROUP_BY_OPTIONS,
  size = "sm",
  className = "w-56",
  disabled = false,
}) => {
  return (
    <div className={className}>
      <UISelect
        size={size}
        options={options}
        value={value}
        onChange={(val) => {
          const resolvedVal = typeof val === "object" && val !== null ? val.value : val;
          if (onChange) onChange(resolvedVal || "none");
        }}
        placeholder="Group By..."
        disabled={disabled}
      />
    </div>
  );
};

export default GroupByDropdown;
