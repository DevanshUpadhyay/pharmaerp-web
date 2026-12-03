import { ROUTES } from "@/constants";

import { LedgerPage, AllLedgerAccountsPage } from "../pages";

const ledgerRoutes = [
  {
    path: ROUTES.LEDGER,
    element: <LedgerPage />,
  },
  {
    path: ROUTES.LEDGER_ACCOUNTS,
    element: <AllLedgerAccountsPage />,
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
