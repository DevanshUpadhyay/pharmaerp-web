import { UIBadge } from "@/components/ui";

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

