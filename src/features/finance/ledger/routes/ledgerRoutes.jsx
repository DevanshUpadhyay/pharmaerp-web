import { ROUTES } from "@/constants";

import { LedgerPage } from "../pages";

const ledgerRoutes = [
  {
    path: ROUTES.LEDGER,
    element: <LedgerPage />,
  },
  {
    path: ROUTES.LEDGER_TYPE_GROUPS(),
    element: <LedgerPage />,
  },
  {
    path: ROUTES.LEDGER_GROUP_ACCOUNTS(),
    element: <LedgerPage />,
  },
  {
    path: ROUTES.LEDGER_ACCOUNT_ENTRIES(),
    element: <LedgerPage />,
  },
];

export default ledgerRoutes;
