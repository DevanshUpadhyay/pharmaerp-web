import { useIsMobile } from "@/hooks";
import LedgerDesktopPage from "./desktop/LedgerDesktopPage";
import LedgerMobilePage from "./mobile/LedgerMobilePage";

const LedgerPage = () => {
  const isMobile = useIsMobile();

  return isMobile ? <LedgerMobilePage /> : <LedgerDesktopPage />;
};

export default LedgerPage;
