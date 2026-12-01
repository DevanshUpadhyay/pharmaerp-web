/**
 * Formats a customer purchase history row or fetched invoice document
 * into the shape expected by BillingInvoiceDetailsDrawer.
 */
const formatIssueDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatPurchaseRowForInvoiceDrawer = (inv = {}, fallbackCustomer = null) => {
  if (!inv) return null;

  const custObj =
    inv.customerObj ||
    (inv.customerId && typeof inv.customerId === "object" ? inv.customerId : null) ||
    fallbackCustomer ||
    {};

  const customerName =
    inv.customer ||
    inv.customerName ||
    custObj.name ||
    custObj.displayName ||
    inv.memberName ||
    "Walk-in Retail Customer";

  const rawPhone =
    inv.phone ||
    inv.customerPhone ||
    inv.customerMobile ||
    custObj.mobile ||
    custObj.displayMobile ||
    custObj.phone ||
    custObj.alternateMobile ||
    "";

  const cleanPhone =
    rawPhone && String(rawPhone).trim() !== "null" && String(rawPhone).trim() !== "undefined"
      ? String(rawPhone).trim()
      : "—";

  const branchObj = inv.branchId && typeof inv.branchId === "object" ? inv.branchId : inv.branch || null;
  const shiftObj =
    inv.shift && typeof inv.shift === "object"
      ? inv.shift
      : inv.shiftId && typeof inv.shiftId === "object"
        ? inv.shiftId
        : null;

  const rawDate = inv.date || inv.createdAt || null;
  const amount = Number(inv.amount ?? inv.grandTotal ?? inv.totalAmount ?? inv.subtotal ?? 0);

  const items = Array.isArray(inv.items)
    ? inv.items.map((item) => {
        const rate = Number(item.rate ?? item.price ?? item.mrp ?? 0);
        const price = Number(item.price ?? item.rate ?? 0);
        return {
          ...item,
          id: item.id || item._id || item.productId,
          name: item.name || item.productName || "Product",
          batch: item.batch || item.batchNo || "—",
          batchNo: item.batchNo || item.batch || "—",
          expiry: item.expiry || item.expiryDate || "—",
          qty: Number(item.qty || 1),
          rate,
          price,
          mrp: Number(item.mrp ?? rate),
          disc: Number(item.disc ?? 0),
          gst: Number(item.gst ?? item.tax ?? 5),
        };
      })
    : [];

  return {
    ...inv,
    id: inv._id || inv.id,
    _id: inv._id || inv.id,
    invoiceNo: inv.invoiceNo || "INV",
    customerId: custObj._id || inv.customerId || null,
    customerObj: custObj._id ? custObj : null,
    customer: customerName,
    customerName,
    phone: cleanPhone,
    customerPhone: cleanPhone,
    branchId: branchObj?._id || inv.branchId || null,
    branchName: inv.branchName || branchObj?.name || "",
    branchCode: inv.branchCode || branchObj?.branchCode || "",
    shiftId: shiftObj?._id || inv.shiftId || null,
    shift: shiftObj,
    shiftStatus: inv.shiftStatus || shiftObj?.status || null,
    issueDate: inv.issueDate || formatIssueDate(rawDate),
    rawDate: rawDate ? new Date(rawDate) : new Date(),
    createdAt: inv.createdAt || rawDate,
    amount,
    grandTotal: Number(inv.grandTotal ?? amount),
    subtotal: Number(inv.subtotal ?? amount),
    discount: Number(inv.discount ?? 0),
    tax: Number(inv.tax ?? 0),
    paymentMode: inv.paymentMode || inv.paymentMethod || "Cash",
    paymentMethod: inv.paymentMethod || inv.paymentMode || "Cash",
    payments: Array.isArray(inv.payments) ? inv.payments : [],
    status: inv.status || "Paid",
    createdByName:
      inv.createdByName ||
      (inv.createdByEmail ? inv.createdByEmail.split("@")[0] : "Cashier"),
    items,
  };
};
