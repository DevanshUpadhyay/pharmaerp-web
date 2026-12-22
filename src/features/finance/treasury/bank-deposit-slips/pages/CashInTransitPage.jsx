import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { API_STATUS, ROUTES } from "@/constants";
import useBankDepositSlip from "../hooks/useBankDepositSlip";
import useCashTransferSlip from "../../cash-transfer-slips/hooks/useCashTransferSlip";
import CashInTransitDesktopPage from "./desktop/CashInTransitDesktopPage";

const CashInTransitPage = () => {
  const navigate = useNavigate();

  const {
    cashInTransit: bankCITSlips,
    getCashInTransit: getBankCIT,
    getCashInTransitStatus: bankCITStatus,
    error: bankError,
  } = useBankDepositSlip();

  const {
    cashInTransit: cashTransferCITSlips,
    totalInTransit: totalCashTransferCIT,
    getCashInTransit: getCashTransferCIT,
    getCashInTransitStatus: cashTransferCITStatus,
    error: cashTransferError,
  } = useCashTransferSlip();

  const fetchCIT = useCallback(async () => {
    await Promise.allSettled([getBankCIT(), getCashTransferCIT()]);
  }, [getBankCIT, getCashTransferCIT]);

  useEffect(() => {
    fetchCIT();
  }, [fetchCIT]);

  const handleRefresh = useCallback(() => {
    fetchCIT();
  }, [fetchCIT]);

  const handleViewBankSlip = useCallback(
    (slipId) => {
      navigate(ROUTES.BANK_DEPOSIT_SLIP_DETAILS(slipId));
    },
    [navigate],
  );

  const handleViewCashTransferSlip = useCallback(
    (slipId) => {
      navigate(ROUTES.CASH_TRANSFER_SLIP_DETAILS(slipId));
    },
    [navigate],
  );

  const isLoading =
    bankCITStatus === API_STATUS.LOADING ||
    cashTransferCITStatus === API_STATUS.LOADING;

  return (
    <CashInTransitDesktopPage
      cashInTransitSlips={bankCITSlips || []}
      cashTransferInTransitSlips={cashTransferCITSlips || []}
      totalCashTransferCIT={totalCashTransferCIT}
      isLoading={isLoading}
      error={bankError || cashTransferError}
      handleRefresh={handleRefresh}
      handleViewDetails={handleViewBankSlip}
      handleViewCashTransferDetails={handleViewCashTransferSlip}
    />
  );
};

export default CashInTransitPage;
