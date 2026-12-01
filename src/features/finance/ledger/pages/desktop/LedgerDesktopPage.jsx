import { useParams } from "react-router-dom";

import LedgerTypesDesktopPage from "./LedgerTypesDesktopPage";
import LedgerGroupsDesktopPage from "./LedgerGroupsDesktopPage";
import LedgerGroupAccountsDesktopPage from "./LedgerGroupAccountsDesktopPage";
import LedgerAccountEntriesDesktopPage from "./LedgerAccountEntriesDesktopPage";

const LedgerDesktopPage = () => {
  const { nature, groupId, accountId } = useParams();

  if (accountId && groupId && nature) {
    return <LedgerAccountEntriesDesktopPage />;
  }
  if (groupId && nature) {
    return <LedgerGroupAccountsDesktopPage />;
  }
  if (nature) {
    return <LedgerGroupsDesktopPage />;
  }
  return <LedgerTypesDesktopPage />;
};

export default LedgerDesktopPage;
