import { useIsMobile } from "@/hooks";
import AllLedgerAccountsDesktopPage from "./desktop/AllLedgerAccountsDesktopPage";
import AllLedgerAccountsMobileView from "./mobile/AllLedgerAccountsMobileView";

const AllLedgerAccountsPage = () => {
  const isMobile = useIsMobile();

  return isMobile ? (
    <AllLedgerAccountsMobileView />
  ) : (
    <AllLedgerAccountsDesktopPage />
  );
};

export default AllLedgerAccountsPage;
