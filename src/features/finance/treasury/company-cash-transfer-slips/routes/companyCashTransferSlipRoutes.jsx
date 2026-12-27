import { ROUTES } from "@/constants";
import CompanyCashTransferSlipsPage from "../pages/CompanyCashTransferSlipsPage";
import CompanyCashTransferSlipDetailsPage from "../pages/CompanyCashTransferSlipDetailsPage";

export const companyCashTransferSlipRoutes = [
  {
    path: ROUTES.COMPANY_CASH_TRANSFER_SLIPS,
    element: <CompanyCashTransferSlipsPage />,
  },
  {
    path: ROUTES.COMPANY_CASH_TRANSFER_SLIP_DETAILS(),
    element: <CompanyCashTransferSlipDetailsPage />,
  },
];

export default companyCashTransferSlipRoutes;
