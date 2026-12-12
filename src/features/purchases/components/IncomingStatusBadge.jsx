import { UIBadge } from "@/components/ui";

export const formatPaymentModeLabel = (mode) => {
  const m = String(mode || "CREDIT").toUpperCase();
  if (m === "CASH") return "Cash";
  if (m === "UPI") return "UPI";
  if (m === "BANK") return "Bank";
  if (m === "SPLIT") return "Split";
  return "Credit";
};

export const IncomingPaymentBadge = ({ paymentStatus, paymentMode }) => {
  const status = String(paymentStatus || "UNPAID").toUpperCase();
  const modeLabel = formatPaymentModeLabel(paymentMode);

  if (status === "PAID") {
    return (
      <UIBadge variant="soft" color="success">
        Paid · {modeLabel}
      </UIBadge>
    );
  }
  if (status === "PARTIAL") {
    return (
      <UIBadge variant="soft" color="warning">
        Partial · {modeLabel}
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="soft" color="neutral">
      Credit Due
    </UIBadge>
  );
};

export const IncomingStatusBadge = ({ status }) => {
  const st = String(status || "PENDING").toUpperCase();
  if (st === "ACCEPTED") {
    return (
      <UIBadge variant="soft" color="success">
        Accepted
      </UIBadge>
    );
  }
  if (st === "REJECTED") {
    return (
      <UIBadge variant="soft" color="error">
        Rejected
      </UIBadge>
    );
  }
  return (
    <UIBadge variant="dot" color="warning">
      Incoming / Pending Acceptance
    </UIBadge>
  );
};

export default IncomingStatusBadge;

