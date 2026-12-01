import { useParams } from "react-router-dom";

import LedgerTypesMobileView from "./LedgerTypesMobileView";
import LedgerGroupsMobileView from "./LedgerGroupsMobileView";
import LedgerGroupAccountsMobileView from "./LedgerGroupAccountsMobileView";
import LedgerAccountEntriesMobileView from "./LedgerAccountEntriesMobileView";

const LedgerMobilePage = () => {
  const { nature, groupId, accountId } = useParams();

  if (accountId && groupId && nature) {
    return <LedgerAccountEntriesMobileView />;
  }
  if (groupId && nature) {
    return <LedgerGroupAccountsMobileView />;
  }
  if (nature) {
    return <LedgerGroupsMobileView />;
  }
  return <LedgerTypesMobileView />;
};

export default LedgerMobilePage;
