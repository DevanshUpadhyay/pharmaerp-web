// src/features/purchases/routes/purchasesRoutes.jsx

import { ROUTES } from "@/constants";
import PurchasesPage from "../pages/PurchasesPage";
import PurchaseOrdersPage from "../pages/PurchaseOrdersPage";
import RequestPoolPage from "../pages/RequestPoolPage";
import CreatePurchaseBillPage from "../pages/CreatePurchaseBillPage";
import PurchaseReturnsPage from "../pages/PurchaseReturnsPage";
import CreatePurchaseReturnPage from "../pages/CreatePurchaseReturnPage";

export const purchasesRoutes = [
  {
    path: ROUTES.PURCHASES,
    element: <PurchasesPage />,
  },
  {
    path: ROUTES.PURCHASE_ORDERS,
    element: <PurchaseOrdersPage />,
  },
  {
    path: ROUTES.REQUEST_POOL,
    element: <RequestPoolPage />,
  },
  {
    path: ROUTES.CREATE_PURCHASE_BILL,
    element: <CreatePurchaseBillPage />,
  },
  {
    path: ROUTES.EDIT_PURCHASE_BILL(),
    element: <CreatePurchaseBillPage />,
  },
  {
    path: ROUTES.PURCHASE_RETURNS,
    element: <PurchaseReturnsPage />,
  },
  {
    path: ROUTES.CREATE_PURCHASE_RETURN,
    element: <CreatePurchaseReturnPage />,
  },
  {
    path: ROUTES.EDIT_PURCHASE_RETURN(),
    element: <CreatePurchaseReturnPage />,
  },
];

export default purchasesRoutes;
