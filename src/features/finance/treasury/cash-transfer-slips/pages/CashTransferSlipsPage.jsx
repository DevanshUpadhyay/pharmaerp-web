import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { API_STATUS, ROUTES } from "@/constants";
import { useIsMobile, useBranchFilter } from "@/hooks";
import { uiToast } from "@/components/ui";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";

import useCashTransferSlip from "../hooks/useCashTransferSlip";
import CashTransferSlipsDesktopPage from "./desktop/CashTransferSlipsDesktopPage";
import CashTransferSlipsMobilePage from "./mobile/CashTransferSlipsMobilePage";
import CreateCashTransferSlipDialog from "../components/CreateCashTransferSlipDialog";
import ViewCashTransferSlipDialog from "../components/ViewCashTransferSlipDialog";
import {
  ConfirmReceiptModal,
  RejectSlipModal,
  CancelSlipModal,
} from "../components/CashTransferSlipActionModals";

const PAGE_LIMIT = 30;

const CashTransferSlipsPage = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [searchParamsUrl, setSearchParamsUrl] = useSearchParams();
  const { currentBranch } = useBranch();
  const {
    isBusinessLevel,
    selectedBranchId,
    setSelectedBranchId,
    queryBranchId,
  } = useBranchFilter();

  const currentBranchId = extractEntityId(currentBranch);

  const {
    cashTransferSlips,
    total,
    summary,
    getCashTransferSlips,
    confirmCashTransferReceipt,
    rejectCashTransferSlip,
    cancelCashTransferSlip,
    getListStatus,
    confirmReceiptStatus,
    rejectStatus,
    cancelStatus,
  } = useCashTransferSlip();

  const [searchParams, setSearchParams] = useState(() => ({
    search: "",
    status: searchParamsUrl.get("status") || "all",
    direction: searchParamsUrl.get("direction") || "all",
    date: "",
  }));
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedSlipForView, setSelectedSlipForView] = useState(null);
  const [confirmTargetSlip, setConfirmTargetSlip] = useState(null);
  const [rejectTargetSlip, setRejectTargetSlip] = useState(null);
  const [cancelTargetSlip, setCancelTargetSlip] = useState(null);

  const urlActionCreate = searchParamsUrl.get("action") === "create";
  const effectiveIsCreateOpen = isCreateOpen || urlActionCreate;

  const fetchSlipsData = useCallback(
    async (targetPage = 1) => {
      try {
        const query = {
          page: targetPage,
          limit: PAGE_LIMIT,
          append: targetPage > 1,
        };
        if (searchParams.search?.trim()) {
          query.search = searchParams.search.trim();
        }
        if (searchParams.status && searchParams.status !== "all") {
          query.status = searchParams.status;
        }
        if (searchParams.direction && searchParams.direction !== "all") {
          query.direction = searchParams.direction;
        }
        if (searchParams.date) {
          query.startDate = searchParams.date;
          query.endDate = searchParams.date;
        }
        if (isBusinessLevel && queryBranchId) {
          query.branchId = queryBranchId;
        }
        await getCashTransferSlips(query);
      } catch (err) {
        console.error("Failed to fetch cash transfer slips:", err);
      }
    },
    [getCashTransferSlips, searchParams, isBusinessLevel, queryBranchId],
  );

  useEffect(() => {
    fetchSlipsData(1);
  }, [fetchSlipsData]);

  const handleRefresh = useCallback(() => {
    setPage(1);
    fetchSlipsData(1);
  }, [fetchSlipsData]);

  const handleLoadMore = useCallback(() => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchSlipsData(nextPage);
  }, [page, fetchSlipsData]);

  const handleSearchChange = useCallback((value) => {
    setPage(1);
    setSearchParams((prev) => ({ ...prev, search: value }));
  }, []);

  const handleFilterChange = useCallback((key, value) => {
    setPage(1);
    setSearchParams((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleBranchFilterChange = useCallback(
    (branchId) => {
      setPage(1);
      setSelectedBranchId(branchId);
    },
    [setSelectedBranchId],
  );

  const handleClearFilters = useCallback(() => {
    setPage(1);
    setSearchParams({
      search: "",
      status: "all",
      direction: "all",
      date: "",
    });
    if (isBusinessLevel) {
      setSelectedBranchId("all");
    }
  }, [isBusinessLevel, setSelectedBranchId]);

  const refreshAfterSlipAction = useCallback(() => {
    setPage(1);
    if (searchParams.status === "PREPARED") {
      setSearchParams((prev) => ({ ...prev, status: "all" }));
      if (searchParamsUrl.get("status")) {
        const next = new URLSearchParams(searchParamsUrl);
        next.delete("status");
        setSearchParamsUrl(next, { replace: true });
      }
      return;
    }
    fetchSlipsData(1);
  }, [
    searchParams.status,
    searchParamsUrl,
    setSearchParamsUrl,
    fetchSlipsData,
  ]);

  const handleConfirmReceipt = useCallback(
    async (slipIdOrSlip, payload = {}) => {
      const slipId =
        typeof slipIdOrSlip === "object" ? slipIdOrSlip._id : slipIdOrSlip;
      try {
        await confirmCashTransferReceipt(slipId, payload);
        uiToast.success(
          "Cash Receipt Confirmed",
          "Cash credited to destination running drawer & open shift.",
        );
        setConfirmTargetSlip(null);
        refreshAfterSlipAction();
      } catch (err) {
        const msg =
          typeof err === "string"
            ? err
            : err?.message || "Failed to confirm cash receipt.";
        uiToast.error("Confirmation Failed", msg);
        throw err;
      }
    },
    [confirmCashTransferReceipt, refreshAfterSlipAction],
  );

  const handleRejectSlip = useCallback(
    async (slipIdOrSlip, payload = {}) => {
      const slipId =
        typeof slipIdOrSlip === "object" ? slipIdOrSlip._id : slipIdOrSlip;
      try {
        await rejectCashTransferSlip(slipId, payload);
        uiToast.warning(
          "Cash Slip Rejected",
          "Cash returned safely to sender branch frozen vault.",
        );
        setRejectTargetSlip(null);
        refreshAfterSlipAction();
      } catch (err) {
        const msg =
          typeof err === "string"
            ? err
            : err?.message || "Failed to reject cash transfer slip.";
        uiToast.error("Rejection Failed", msg);
        throw err;
      }
    },
    [rejectCashTransferSlip, refreshAfterSlipAction],
  );

  const handleCancelSlip = useCallback(
    async (slipIdOrSlip, payload = {}) => {
      const slipId =
        typeof slipIdOrSlip === "object" ? slipIdOrSlip._id : slipIdOrSlip;
      try {
        await cancelCashTransferSlip(slipId, payload);
        uiToast.warning(
          "Cash Slip Cancelled",
          "Cash restored to sender branch frozen vault.",
        );
        setCancelTargetSlip(null);
        refreshAfterSlipAction();
      } catch (err) {
        const msg =
          typeof err === "string"
            ? err
            : err?.message || "Failed to cancel cash transfer slip.";
        uiToast.error("Cancellation Failed", msg);
        throw err;
      }
    },
    [cancelCashTransferSlip, refreshAfterSlipAction],
  );

  const handleCloseCreate = useCallback(() => {
    setIsCreateOpen(false);
    if (searchParamsUrl.get("action")) {
      const next = new URLSearchParams(searchParamsUrl);
      next.delete("action");
      setSearchParamsUrl(next, { replace: true });
    }
  }, [searchParamsUrl, setSearchParamsUrl]);

  const isLoading = getListStatus === API_STATUS.LOADING;
  const confirmLoading = confirmReceiptStatus === API_STATUS.LOADING;
  const rejectLoading = rejectStatus === API_STATUS.LOADING;
  const cancelLoading = cancelStatus === API_STATUS.LOADING;

  const hasMore = (cashTransferSlips?.length || 0) < (total || 0);

  const pageProps = {
    cashTransferSlips: cashTransferSlips || [],
    total,
    summary,
    searchParams,
    isLoading,
    hasMore,
    onLoadMore: handleLoadMore,
    handleSearchChange,
    handleFilterChange,
    handleClearFilters,
    handleViewDetails: (slip) => setSelectedSlipForView(slip),
    handleOpenDetailsPage: (slipId) =>
      navigate(ROUTES.CASH_TRANSFER_SLIP_DETAILS(slipId)),
    handleOpenConfirmModal: (slip) => setConfirmTargetSlip(slip),
    handleOpenRejectModal: (slip) => setRejectTargetSlip(slip),
    handleOpenCancelModal: (slip) => setCancelTargetSlip(slip),
    handleCreateNew: () => setIsCreateOpen(true),
    handleRefresh,
    isBusinessLevel,
    currentBranchId,
    selectedBranchId,
    setSelectedBranchId: handleBranchFilterChange,
  };

  return (
    <>
      {isMobile ? (
        <CashTransferSlipsMobilePage {...pageProps} />
      ) : (
        <CashTransferSlipsDesktopPage {...pageProps} />
      )}

      <CreateCashTransferSlipDialog
        isOpen={effectiveIsCreateOpen}
        onClose={handleCloseCreate}
        onSuccess={() => fetchSlipsData(1)}
        defaultFromBranchId={
          isBusinessLevel && selectedBranchId !== "all"
            ? selectedBranchId
            : undefined
        }
      />

      <ViewCashTransferSlipDialog
        isOpen={Boolean(selectedSlipForView)}
        onClose={() => setSelectedSlipForView(null)}
        slip={selectedSlipForView}
        slipId={selectedSlipForView?._id}
        onConfirmReceipt={handleConfirmReceipt}
        onRejectSlip={handleRejectSlip}
        onCancelSlip={handleCancelSlip}
        confirmReceiptLoading={confirmLoading}
        rejectLoading={rejectLoading}
        cancelLoading={cancelLoading}
      />

      <ConfirmReceiptModal
        isOpen={Boolean(confirmTargetSlip)}
        onClose={() => setConfirmTargetSlip(null)}
        slip={confirmTargetSlip}
        isLoading={confirmLoading}
        onConfirm={(payload) =>
          handleConfirmReceipt(confirmTargetSlip?._id, payload)
        }
      />

      <RejectSlipModal
        isOpen={Boolean(rejectTargetSlip)}
        onClose={() => setRejectTargetSlip(null)}
        slip={rejectTargetSlip}
        isLoading={rejectLoading}
        onConfirm={(payload) =>
          handleRejectSlip(rejectTargetSlip?._id, payload)
        }
      />

      <CancelSlipModal
        isOpen={Boolean(cancelTargetSlip)}
        onClose={() => setCancelTargetSlip(null)}
        slip={cancelTargetSlip}
        isLoading={cancelLoading}
        onConfirm={(payload) =>
          handleCancelSlip(cancelTargetSlip?._id, payload)
        }
      />
    </>
  );
};

export default CashTransferSlipsPage;
