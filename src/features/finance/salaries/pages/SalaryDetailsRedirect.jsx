import { Navigate, useParams } from "react-router-dom";
import { ROUTES } from "@/constants";

/**
 * Legacy redirect for /finance/salaries/:salaryId links so bookmarks open the SalarySlipDialog.
 */
const SalaryDetailsRedirect = () => {
  const { salaryId } = useParams();
  const target = salaryId
    ? `${ROUTES.SALARIES}?salaryId=${encodeURIComponent(salaryId)}`
    : ROUTES.SALARIES;
  return <Navigate to={target} replace />;
};

export default SalaryDetailsRedirect;
