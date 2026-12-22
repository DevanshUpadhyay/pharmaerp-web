import { ROUTES } from "@/constants";

import CashTransferSlipsPage from "../pages/CashTransferSlipsPage";
import CashTransferSlipDetailsPage from "../pages/CashTransferSlipDetailsPage";

const cashTransferSlipRoutes = [
  {
    path: ROUTES.CASH_TRANSFER_SLIPS,
    element: <CashTransferSlipsPage />,
  },
  {
    path: ROUTES.CASH_TRANSFER_SLIP_DETAILS(),
    element: <CashTransferSlipDetailsPage />,
  },
];

export default cashTransferSlipRoutes;
