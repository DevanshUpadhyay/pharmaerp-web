import { useEffect, useState, useCallback, useMemo } from "react";
import { useCompanyFilter, useIsMobile } from "@/hooks";
import { API_STATUS } from "@/constants";
import useCompanyCash from "../hooks/useCompanyCash";
import useCompanyCashTransferSlip from "@/features/finance/treasury/company-cash-transfer-slips/hooks/useCompanyCashTransferSlip";
import CompanyCashDesktopPage from "./desktop/CompanyCashDesktopPage";
import CompanyCashMobilePage from "./mobile/CompanyCashMobilePage";
import InitializeCompanyCashModal from "../components/InitializeCompanyCashModal";
import CompanyCashDepositModal from "../components/CompanyCashDepositModal";
import CompanyCashWithdrawModal from "../components/CompanyCashWithdrawModal";
import ViewCompanyCashTransactionDialog from "../components/ViewCompanyCashTransactionDialog";
import ViewCompanyCashTransferSlipDialog from "@/features/finance/treasury/company-cash-transfer-slips/components/ViewCompanyCashTransferSlipDialog";
import {
  ConfirmCompanyReceiptModal,
  RejectCompanySlipModal,
} from "@/features/finance/treasury/company-cash-transfer-slips/components/CompanyCashTransferSlipActionModals";

export const CompanyCashPage = () => {
  const isMobile = useIsMobile();
  const {
    activeCompanyId,
    selectedCompanyId,
    setSelectedCompanyId,
    companies = [],
    currentCompany,
    selectedCompany,
  } = useCompanyFilter();

  const effectiveCompanyId = useMemo(
    () =>
      (selectedCompanyId && selectedCompanyId !== "all" ? selectedCompanyId : null) ||
      activeCompanyId ||
      (companies.length > 0 ? companies[0]?._id : null) ||
      null,
    [selectedCompanyId, activeCompanyId, companies],
  );

  const activeCompanyObj = useMemo(
    () =>
      selectedCompany ||
      (companies || []).find((c) => String(c._id) === String(effectiveCompanyId)) ||
      currentCompany ||
      (companies.length === 1 ? companies[0] : null) ||
      null,
    [selectedCompany, companies, effectiveCompanyId, currentCompany],
  );

  const {
    isInitialized,
    companyCash,
    totalBalance,
    denominations,
    transactions,
    txMeta,
    fetchStatus,
    initializeStatus,
    depositStatus,
    withdrawStatus,
    txListStatus,
    error,
    loadOverview,
    initialize,
    deposit,
    withdraw,
    loadTransactions,
  } = useCompanyCash();

  const {
    cashInTransit: incomingSlips,
    totalInTransit: incomingTotal,
    inTransitStatus,
    confirmStatus,
    rejectStatus,
    loadCashInTransit,
    confirmReceipt,
    rejectSlip,
  } = useCompanyCashTransferSlip();

  const [searchQuery, setSearchQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");

  const [initOpen, setInitOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);

  const [viewSlipTarget, setViewSlipTarget] = useState(null);
  const [confirmSlipTarget, setConfirmSlipTarget] = useState(null);
  const [rejectSlipTarget, setRejectSlipTarget] = useState(null);

  const refreshAll = useCallback(() => {
    if (!effectiveCompanyId) return;
    loadOverview({ companyId: effectiveCompanyId }).catch(() => {});
    loadTransactions({
      companyId: effectiveCompanyId,
      page: 1,
      limit: 25,
      append: false,
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      ...(directionFilter !== "all" ? { direction: directionFilter } : {}),
      ...(sourceFilter !== "all" ? { sourceType: sourceFilter } : {}),
    }).catch(() => {});
    loadCashInTransit({ companyId: effectiveCompanyId }).catch(() => {});
  }, [
    effectiveCompanyId,
    searchQuery,
    directionFilter,
    sourceFilter,
    loadOverview,
    loadTransactions,
    loadCashInTransit,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleLoadMoreTx = useCallback(() => {
    if (!effectiveCompanyId || !txMeta.hasMore || txListStatus === API_STATUS.LOADING) return;
    loadTransactions({
      companyId: effectiveCompanyId,
      page: (txMeta.page || 1) + 1,
      limit: 25,
      append: true,
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      ...(directionFilter !== "all" ? { direction: directionFilter } : {}),
      ...(sourceFilter !== "all" ? { sourceType: sourceFilter } : {}),
    }).catch(() => {});
  }, [
    effectiveCompanyId,
    txMeta,
    txListStatus,
    searchQuery,
    directionFilter,
    sourceFilter,
    loadTransactions,
  ]);

  const sharedProps = {
    isInitialized,
    companyCash,
    activeCompany: activeCompanyObj,
    totalBalance,
    denominations,
    transactions,
    txMeta,
    incomingSlips: incomingSlips || [],
    incomingTotal: incomingTotal || 0,
    isIncomingLoading: inTransitStatus === API_STATUS.LOADING,
    error,
    isLoading: fetchStatus === API_STATUS.LOADING,
    isTxLoading: txListStatus === API_STATUS.LOADING,
    hasError: fetchStatus === API_STATUS.ERROR,
    selectedCompanyId:
      selectedCompanyId && selectedCompanyId !== "all"
        ? selectedCompanyId
        : effectiveCompanyId || "all",
    onCompanyChange: setSelectedCompanyId,
    searchQuery,
    onSearchChange: setSearchQuery,
    directionFilter,
    onDirectionChange: setDirectionFilter,
    sourceFilter,
    onSourceChange: setSourceFilter,
    onResetTxFilters: () => {
      setSearchQuery("");
      setDirectionFilter("all");
      setSourceFilter("all");
    },
    onRefresh: refreshAll,
    onLoadMoreTx: handleLoadMoreTx,
    onOpenInit: () => setInitOpen(true),
    onOpenDeposit: () => setDepositOpen(true),
    onOpenWithdraw: () => setWithdrawOpen(true),
    onViewTx: (tx) => setSelectedTx(tx),
    onViewIncomingSlip: (slip) => setViewSlipTarget(slip),
    onConfirmIncomingSlip: (slip) => setConfirmSlipTarget(slip),
    onRejectIncomingSlip: (slip) => setRejectSlipTarget(slip),
  };

  return (
    <>
      {isMobile ? (
        <CompanyCashMobilePage {...sharedProps} />
      ) : (
        <CompanyCashDesktopPage {...sharedProps} />
      )}

      <InitializeCompanyCashModal
        isOpen={initOpen}
        onClose={() => setInitOpen(false)}
        company={activeCompanyObj}
        onSubmit={async (payload) => {
          await initialize({
            ...payload,
            ...(effectiveCompanyId ? { companyId: effectiveCompanyId } : {}),
          });
          refreshAll();
        }}
        isLoading={initializeStatus === API_STATUS.LOADING}
      />

      <CompanyCashDepositModal
        isOpen={depositOpen}
        onClose={() => setDepositOpen(false)}
        company={activeCompanyObj}
        currentBalance={totalBalance}
        onSubmit={async (payload) => {
          await deposit({
            ...payload,
            ...(effectiveCompanyId ? { companyId: effectiveCompanyId } : {}),
          });
          refreshAll();
        }}
        isLoading={depositStatus === API_STATUS.LOADING}
      />

      <CompanyCashWithdrawModal
        isOpen={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        company={activeCompanyObj}
        currentBalance={totalBalance}
        availableDenominations={denominations}
        onSubmit={async (payload) => {
          await withdraw({
            ...payload,
            ...(effectiveCompanyId ? { companyId: effectiveCompanyId } : {}),
          });
          refreshAll();
        }}
        isLoading={withdrawStatus === API_STATUS.LOADING}
      />

      <ViewCompanyCashTransactionDialog
        isOpen={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
      />

      <ViewCompanyCashTransferSlipDialog
        isOpen={Boolean(viewSlipTarget)}
        onClose={() => setViewSlipTarget(null)}
        slip={viewSlipTarget}
        slipId={viewSlipTarget?._id}
        onConfirmReceipt={(s) => {
          setViewSlipTarget(null);
          setConfirmSlipTarget(s);
        }}
        onRejectSlip={(s) => {
          setViewSlipTarget(null);
          setRejectSlipTarget(s);
        }}
      />

      <ConfirmCompanyReceiptModal
        isOpen={Boolean(confirmSlipTarget)}
        onClose={() => setConfirmSlipTarget(null)}
        slip={confirmSlipTarget}
        isLoading={confirmStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await confirmReceipt(slipId, payload);
          refreshAll();
        }}
      />

      <RejectCompanySlipModal
        isOpen={Boolean(rejectSlipTarget)}
        onClose={() => setRejectSlipTarget(null)}
        slip={rejectSlipTarget}
        isLoading={rejectStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await rejectSlip(slipId, payload);
          refreshAll();
        }}
      />
    </>
  );
};

export default CompanyCashPage;
