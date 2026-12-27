import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { API_STATUS, ROUTES } from "@/constants";
import { useCompanyFilter } from "@/hooks";
import useBankDepositSlip from "../hooks/useBankDepositSlip";
import useCompanyCashTransferSlip from "../../company-cash-transfer-slips/hooks/useCompanyCashTransferSlip";
import ViewCompanyCashTransferSlipDialog from "../../company-cash-transfer-slips/components/ViewCompanyCashTransferSlipDialog";
import {
  ConfirmCompanyReceiptModal,
  RejectCompanySlipModal,
  CancelCompanySlipModal,
} from "../../company-cash-transfer-slips/components/CompanyCashTransferSlipActionModals";
import CashInTransitDesktopPage from "./desktop/CashInTransitDesktopPage";

const CashInTransitPage = () => {
  const navigate = useNavigate();
  const { isBusinessLevel } = useCompanyFilter();

  const [viewCompanySlip, setViewCompanySlip] = useState(null);
  const [confirmCompanySlip, setConfirmCompanySlip] = useState(null);
  const [rejectCompanySlip, setRejectCompanySlip] = useState(null);
  const [cancelCompanySlip, setCancelCompanySlip] = useState(null);

  const {
    cashInTransit: bankCITSlips,
    getCashInTransit: getBankCIT,
    getCashInTransitStatus: bankCITStatus,
    error: bankError,
  } = useBankDepositSlip();

  const {
    cashInTransit: companyTransferCITSlips,
    totalInTransit: totalCompanyTransferCIT,
    loadCashInTransit: getCompanyTransferCIT,
    inTransitStatus: companyTransferCITStatus,
    confirmReceipt,
    rejectSlip,
    cancelSlip,
    confirmStatus,
    rejectStatus,
    cancelStatus,
    error: companyTransferError,
  } = useCompanyCashTransferSlip();

  const fetchCIT = useCallback(async () => {
    await Promise.allSettled([getBankCIT(), getCompanyTransferCIT()]);
  }, [getBankCIT, getCompanyTransferCIT]);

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

  const handleViewCompanyTransferSlip = useCallback(
    (slipId) => {
      const matched = (companyTransferCITSlips || []).find(
        (s) => String(s._id) === String(slipId),
      );
      setViewCompanySlip(matched || { _id: slipId });
    },
    [companyTransferCITSlips],
  );

  const isLoading =
    bankCITStatus === API_STATUS.LOADING ||
    companyTransferCITStatus === API_STATUS.LOADING;

  return (
    <>
      <CashInTransitDesktopPage
        cashInTransitSlips={bankCITSlips || []}
        companyTransferInTransitSlips={companyTransferCITSlips || []}
        totalCompanyTransferCIT={totalCompanyTransferCIT}
        isLoading={isLoading}
        error={bankError || companyTransferError}
        handleRefresh={handleRefresh}
        handleViewDetails={handleViewBankSlip}
        handleViewCompanyTransferDetails={handleViewCompanyTransferSlip}
      />

      <ViewCompanyCashTransferSlipDialog
        isOpen={Boolean(viewCompanySlip)}
        onClose={() => setViewCompanySlip(null)}
        slip={viewCompanySlip}
        slipId={viewCompanySlip?._id}
        onConfirmReceipt={(s) => {
          setViewCompanySlip(null);
          setConfirmCompanySlip(s);
        }}
        onRejectSlip={(s) => {
          setViewCompanySlip(null);
          setRejectCompanySlip(s);
        }}
        onCancelSlip={
          !isBusinessLevel
            ? (s) => {
                setViewCompanySlip(null);
                setCancelCompanySlip(s);
              }
            : undefined
        }
      />

      <ConfirmCompanyReceiptModal
        isOpen={Boolean(confirmCompanySlip)}
        onClose={() => setConfirmCompanySlip(null)}
        slip={confirmCompanySlip}
        isLoading={confirmStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await confirmReceipt(slipId, payload);
          fetchCIT();
        }}
      />

      <RejectCompanySlipModal
        isOpen={Boolean(rejectCompanySlip)}
        onClose={() => setRejectCompanySlip(null)}
        slip={rejectCompanySlip}
        isLoading={rejectStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await rejectSlip(slipId, payload);
          fetchCIT();
        }}
      />

      <CancelCompanySlipModal
        isOpen={Boolean(cancelCompanySlip)}
        onClose={() => setCancelCompanySlip(null)}
        slip={cancelCompanySlip}
        isLoading={cancelStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await cancelSlip(slipId, payload);
          fetchCIT();
        }}
      />
    </>
  );
};

export default CashInTransitPage;
