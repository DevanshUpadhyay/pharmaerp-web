import { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCompanyFilter, useIsMobile } from "@/hooks";
import useBranch from "@/features/branch/hooks/useBranch";
import { extractEntityId } from "@/features/employees/constants/employee.constant";
import { API_STATUS, ROUTES } from "@/constants";
import useCompanyCashTransferSlip from "../hooks/useCompanyCashTransferSlip";
import CompanyCashTransferSlipsDesktopPage from "./desktop/CompanyCashTransferSlipsDesktopPage";
import CompanyCashTransferSlipsMobilePage from "./mobile/CompanyCashTransferSlipsMobilePage";
import CreateCompanyCashTransferSlipDialog from "../components/CreateCompanyCashTransferSlipDialog";
import ViewCompanyCashTransferSlipDialog from "../components/ViewCompanyCashTransferSlipDialog";
import { CancelCompanySlipModal } from "../components/CompanyCashTransferSlipActionModals";

export const CompanyCashTransferSlipsPage = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeCompanyId } = useCompanyFilter();
  const { currentBranch } = useBranch();

  const activeBranchId = extractEntityId(currentBranch);
  const activeBranchName = currentBranch?.branchCode
    ? `${currentBranch.name} (${currentBranch.branchCode})`
    : currentBranch?.name || "Active Branch";

  const {
    slips,
    total,
    summary,
    page,
    hasMore,
    listStatus,
    createStatus,
    cancelStatus,
    loadSlips,
    createSlip,
    cancelSlip,
  } = useCompanyCashTransferSlip();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all");
  const [dateFilter, setDateFilter] = useState("");

  const [createOpen, setCreateOpen] = useState(searchParams.get("action") === "create");
  const [viewSlip, setViewSlip] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const refreshList = useCallback(() => {
    if (!activeBranchId) return;
    loadSlips({
      page: 1,
      limit: 30,
      append: false,
      ...(activeCompanyId ? { companyId: activeCompanyId } : {}),
      fromBranchId: activeBranchId,
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(dateFilter ? { startDate: dateFilter, endDate: dateFilter } : {}),
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
    }).catch(() => {});
  }, [activeCompanyId, activeBranchId, statusFilter, dateFilter, searchQuery, loadSlips]);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  const handleLoadMore = useCallback(() => {
    if (!activeBranchId || !hasMore || listStatus === API_STATUS.LOADING) return;
    loadSlips({
      page: (page || 1) + 1,
      limit: 30,
      append: true,
      ...(activeCompanyId ? { companyId: activeCompanyId } : {}),
      fromBranchId: activeBranchId,
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(dateFilter ? { startDate: dateFilter, endDate: dateFilter } : {}),
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
    }).catch(() => {});
  }, [
    activeBranchId,
    activeCompanyId,
    hasMore,
    listStatus,
    page,
    statusFilter,
    dateFilter,
    searchQuery,
    loadSlips,
  ]);

  const handleCloseCreate = useCallback(() => {
    setCreateOpen(false);
    if (searchParams.get("action")) {
      const next = new URLSearchParams(searchParams);
      next.delete("action");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const sharedProps = {
    slips,
    total,
    summary,
    hasMore,
    isLoading: listStatus === API_STATUS.LOADING,
    branchName: activeBranchName,
    searchQuery,
    onSearchChange: setSearchQuery,
    statusFilter,
    onStatusChange: setStatusFilter,
    dateFilter,
    onDateChange: setDateFilter,
    onResetFilters: () => {
      setSearchQuery("");
      setStatusFilter("all");
      setDateFilter("");
    },
    onRefresh: refreshList,
    onLoadMore: handleLoadMore,
    onOpenCreate: () => setCreateOpen(true),
    onViewSlip: (s) => setViewSlip(s),
    onOpenDetailsPage: (id) => navigate(ROUTES.COMPANY_CASH_TRANSFER_SLIP_DETAILS(id)),
    onCancelSlip: (s) => setCancelTarget(s),
  };

  return (
    <>
      {isMobile ? (
        <CompanyCashTransferSlipsMobilePage {...sharedProps} />
      ) : (
        <CompanyCashTransferSlipsDesktopPage {...sharedProps} />
      )}

      <CreateCompanyCashTransferSlipDialog
        isOpen={createOpen}
        onClose={handleCloseCreate}
        isLoading={createStatus === API_STATUS.LOADING}
        onSubmit={async (payload) => {
          const res = await createSlip(payload);
          refreshList();
          return res?.data ?? res;
        }}
      />

      <ViewCompanyCashTransferSlipDialog
        isOpen={Boolean(viewSlip)}
        onClose={() => setViewSlip(null)}
        slip={viewSlip}
        onCancelSlip={(s) => {
          setViewSlip(null);
          setCancelTarget(s);
        }}
      />

      <CancelCompanySlipModal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        slip={cancelTarget}
        isLoading={cancelStatus === API_STATUS.LOADING}
        onConfirm={async (slipId, payload) => {
          await cancelSlip(slipId, payload);
          refreshList();
        }}
      />
    </>
  );
};

export default CompanyCashTransferSlipsPage;
