// src/features/parties/customers/constants/customerConstants.js

export const CUSTOMER_TYPE = {
  B2C: "B2C",
  B2B: "B2B",
};

export const CUSTOMER_CATEGORY = {
  RETAIL: "retail",
  WHOLESALE: "wholesale",
  HOSPITAL: "hospital",
  CLINIC: "clinic",
  CORPORATE: "corporate",
  WALK_IN: "walk_in",
  OTHER: "other",
};

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const isValidGstNumber = (val) =>
  Boolean(val && GSTIN_REGEX.test(String(val).trim().toUpperCase()));

export const CUSTOMER_TYPE_OPTIONS = [
  {
    label: "B2C",
    value: "B2C",
    description: "Consumer / patient billing — ledger created only on Credit or Advance",
  },
  {
    label: "B2B",
    value: "B2B",
    description: "GST-registered business party with mandatory GSTIN & dedicated ledger",
  },
];

export const CUSTOMER_CATEGORY_OPTIONS = [
  { label: "Retail", value: "retail", description: "Retail pharmacy buyer / local store" },
  { label: "Wholesale", value: "wholesale", description: "Bulk wholesale medical distributor" },
  { label: "Hospital", value: "hospital", description: "Hospital pharmacy & institutional buyer" },
  { label: "Clinic", value: "clinic", description: "Clinic / doctor dispensary buyer" },
  { label: "Corporate", value: "corporate", description: "Corporate / institutional organization" },
  { label: "Other", value: "other", description: "Other customer category" },
];

export const WALK_IN_CATEGORY_OPTION = {
  label: "Walk-in",
  value: "walk_in",
  description: "Default singleton walk-in counter customer",
};

export const ALL_CATEGORY_FILTER_OPTIONS = [
  { label: "Walk-in", value: "walk_in" },
  ...CUSTOMER_CATEGORY_OPTIONS,
];

export const isWalkInCustomer = (cust) => {
  if (!cust) return false;
  const cat = String(cust.customerCategory || "").toLowerCase();
  const type = String(cust.customerType || cust.type || "").toLowerCase();
  const code = String(cust.customerCode || "").toUpperCase();
  const disp = String(cust.displayType || "").toLowerCase();
  return Boolean(
    cust.isWalkIn ||
      cat === "walk_in" ||
      type === "walk_in" ||
      disp === "walk_in" ||
      code === "WALK-IN"
  );
};

export const normalizeCustomerType = (custOrRawType) => {
  if (custOrRawType && typeof custOrRawType === "object") {
    const raw = String(custOrRawType.customerType || custOrRawType.type || "").toUpperCase();
    if (raw === "B2B" || raw === "B2C") return raw;
    const cat = String(
      custOrRawType.customerCategory || custOrRawType.customerType || custOrRawType.type || ""
    ).toLowerCase();
    if (cat === "wholesale") return "B2B";
    if (cat === "retail" && isValidGstNumber(custOrRawType.gstNumber || custOrRawType.gstin)) return "B2B";
    return "B2C";
  }
  const raw = String(custOrRawType || "").toUpperCase();
  if (raw === "B2B" || raw === "B2C") return raw;
  return String(custOrRawType || "").toLowerCase() === "wholesale" ? "B2B" : "B2C";
};

export const normalizeCustomerCategory = (custOrRawCat) => {
  if (custOrRawCat && typeof custOrRawCat === "object") {
    if (isWalkInCustomer(custOrRawCat)) return "walk_in";
    if (custOrRawCat.customerCategory) return String(custOrRawCat.customerCategory).toLowerCase();
    const legacy = String(custOrRawCat.customerType || custOrRawCat.type || "").toLowerCase();
    if (["retail", "wholesale", "hospital", "clinic", "corporate", "walk_in", "other"].includes(legacy)) {
      return legacy;
    }
    return "retail";
  }
  const raw = String(custOrRawCat || "").toLowerCase();
  return ["retail", "wholesale", "hospital", "clinic", "corporate", "walk_in", "other"].includes(raw)
    ? raw
    : "retail";
};

export const formatCustomerCategory = (category) => {
  const map = {
    walk_in: "Walk-in",
    retail: "Retail",
    wholesale: "Wholesale",
    hospital: "Hospital",
    clinic: "Clinic",
    corporate: "Corporate",
    other: "Other",
  };
  return map[String(category || "").toLowerCase()] || "Retail";
};
