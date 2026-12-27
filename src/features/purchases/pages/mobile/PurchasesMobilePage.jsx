// src/features/purchases/pages/mobile/PurchasesMobilePage.jsx

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Plus,
  CheckCircle2,
  ArrowDownLeft,
  Link2,
} from "lucide-react";
import { UIButton, UIBadge } from "@/components/ui";
import { PermissionGate } from "@/components/common/PermissionGate";
import { cn } from "@/lib/utils";
import { CreatePurchaseOrderModal } from "../../components/CreatePurchaseOrderModal";
import { PurchaseOrderDetailsModal } from "../../components/PurchaseOrderDetailsModal";
import { IncomingPurchasesModal } from "../../components/IncomingPurchasesModal";
import purchaseBillService from "../../services/purchaseBillService";
import { BranchFilterSelect } from "@/components/shared";
import { useBranchFilter } from "@/hooks";

const STATUS_BADGE_MAP = {
  DRAFT: { label: "Draft", color: "neutral" },
  PENDING: { label: "Pending", color: "warning" },
  ACCEPTED: { label: "Accepted", color: "info" },
  PARTIAL: { label: "Partial", color: "warning" },
  BILLED: { label: "Billed", color: "success" },
  DISPATCHED: { label: "Dispatched", color: "success" },
  CANCELLED: { label: "Cancelled", color: "error" },
};

export const PurchasesMobilePage = () => {
  const { isBusinessLevel, selectedBranchId, setSelectedBranchId, queryBranchId } =
    useBranchFilter();
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, inProgress: 0, totalValue: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [selectedPO, setSelectedPO] = useState(null);
  const [isIncomingModalOpen, setIsIncomingModalOpen] = useState(false);
  const [incomingPendingCount, setIncomingPendingCount] = useState(0);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { page: 1, limit: 50 };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedStatus !== "all") params.status = selectedStatus;
      if (queryBranchId) params.branchId = queryBranchId;

      const res = await purchaseBillService.getPurchaseOrders(params);
      const data = res?.data?.data || {};
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      if (data.stats) setStats(data.stats);
    } catch {
      showToast("Failed to load purchase orders");
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, selectedStatus, queryBranchId, showToast]);

  const fetchIncomingPendingCount = useCallback(async () => {
    try {
      const res = await purchaseBillService.getIncomingConsignments({
        status: "PENDING",
        page: 1,
        limit: 1,
      });
      const data = res.data?.data || {};
      setIncomingPendingCount(data.pendingCount ?? data.total ?? 0);
    } catch {
      // silent count fetch
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchOrders]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIncomingPendingCount();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchIncomingPendingCount]);

  const statusTabs = useMemo(
    () => [
      { id: "all", label: "All" },
      { id: "DRAFT", label: "Draft" },
      { id: "PENDING", label: "Pending" },
      { id: "ACCEPTED", label: "Accepted" },
      { id: "BILLED", label: "Billed" },
    ],
    []
  );

  const handleCreateSuccess = (newPO) => {
    showToast(`Draft PO ${newPO?.poNumber || ""} saved`);
    fetchOrders();
  };

  const handleUpdateSuccess = (updatedPO) => {
    setEditingPO(null);
    showToast(`Draft PO ${updatedPO?.poNumber || ""} updated`);
    fetchOrders();
  };

  const handleEditPO = (po) => {
    setEditingPO(po);
    setIsCreateOpen(true);
  };

  const handleSendPO = async (poId) => {
    try {
      const res = await purchaseBillService.sendPurchaseOrder(poId);
      const updated = res?.data?.data;
      showToast(
        updated?.isSyncedToPanel
          ? `PO ${updated.poNumber} sent to supplier's Sales Orders`
          : `PO ${updated?.poNumber || ""} sent`
      );
      fetchOrders();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to send PO");
    }
  };

  const handleCancelPO = async (poId) => {
    try {
      await purchaseBillService.cancelPurchaseOrder(poId);
      showToast("Purchase order cancelled");
      fetchOrders();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to cancel PO");
    }
  };

  return (
    <section className="min-h-[100dvh] w-full bg-bg px-3.5 pt-3 pb-24 font-sans space-y-4">
      {toastMessage && (
        <div className="fixed top-4 left-4 right-4 z-[9999] flex items-center gap-2 rounded-xl border border-primary/30 bg-surface/95 p-3 text-xs font-semibold text-text shadow-xl backdrop-blur-md">
          <CheckCircle2 className="size-4 text-primary shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-text tracking-tight">Purchase Orders</h1>
          <p className="text-xs text-text-muted">{stats.total} purchase orders</p>
        </div>

        <div className="flex items-center gap-1.5">
          <UIButton
            variant="outline"
            size="xs"
            onClick={() => setIsIncomingModalOpen(true)}
            startIcon={<ArrowDownLeft className="size-3.5 text-primary" />}
            className="border-primary/35 text-primary"
          >
            Incoming{incomingPendingCount > 0 ? ` (${incomingPendingCount})` : ""}
          </UIButton>

          <PermissionGate permission="purchase:create">
            <UIButton
              variant="primary"
              size="xs"
              onClick={() => setIsCreateOpen(true)}
              startIcon={<Plus className="size-3.5" />}
            >
              Create PO
            </UIButton>
          </PermissionGate>
        </div>
      </div>

      {/* Mini Stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl border border-border bg-surface shadow-2xs">
          <p className="text-[11px] text-text-muted font-medium">Order Pipeline</p>
          <p className="text-base font-extrabold font-mono text-text mt-0.5 tabular-nums">
            ₹{Number(stats.totalValue || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-border bg-surface shadow-2xs">
          <p className="text-[11px] text-text-muted font-medium">Pending Supplier</p>
          <p className="text-base font-extrabold font-mono text-primary mt-0.5 tabular-nums">
            {stats.pending} Orders
          </p>
        </div>
      </div>

      {/* Search & Tabs */}
      <div className="space-y-2">
        {isBusinessLevel && (
          <BranchFilterSelect
            value={selectedBranchId}
            onChange={setSelectedBranchId}
            size="sm"
            className="w-full"
          />
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search POs or suppliers..."
            className="w-full rounded-xl border border-border bg-surface-alt/70 pl-9 pr-3 py-2 text-xs text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedStatus(tab.id)}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap",
                selectedStatus === tab.id
                  ? "bg-primary text-primary-contrast shadow-2xs"
                  : "bg-surface-alt text-text-muted border border-border/70"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* PO Card List */}
      <div className="space-y-2.5">
        {isLoading ? (
          <div className="p-6 text-center text-xs text-text-muted">Loading purchase orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-6 rounded-xl border border-border bg-surface text-center text-xs text-text-muted">
            No purchase orders found.
          </div>
        ) : (
          orders.map((po) => {
            const meta = STATUS_BADGE_MAP[po.status] || { label: po.status, color: "neutral" };
            return (
              <div
                key={po.id}
                onClick={() => setSelectedPO(po)}
                className="p-3.5 rounded-xl border border-border bg-surface shadow-2xs space-y-2 cursor-pointer hover:border-primary/40 active:scale-[0.99] transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-primary text-xs">{po.poNumber}</span>
                    <p className="font-bold text-xs text-text mt-0.5 truncate">
                      {po.supplier?.businessName || "Supplier"}
                    </p>
                  </div>
                  <UIBadge variant="soft" color={meta.color} size="sm">
                    {meta.label}
                  </UIBadge>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-border/60">
                  <span className="text-text-muted text-[11px] inline-flex items-center gap-1">
                    {po.isSyncedToPanel ? (
                      <>
                        <Link2 className="size-3 text-success" />
                        Synced
                      </>
                    ) : (
                      `Due: ${po.expectedDelivery || "—"}`
                    )}
                  </span>
                  <span className="font-mono font-extrabold text-text tabular-nums">
                    ₹{Number(po.totals?.grandTotal || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create / Edit Draft Modal */}
      <CreatePurchaseOrderModal
        isOpen={isCreateOpen}
        editingPO={editingPO}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingPO(null);
        }}
        onCreated={handleCreateSuccess}
        onUpdated={handleUpdateSuccess}
      />

      {/* Details Modal */}
      <PurchaseOrderDetailsModal
        po={selectedPO}
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPO(null)}
        onEditPO={handleEditPO}
        onSendPO={handleSendPO}
        onCancelPO={handleCancelPO}
      />

      {/* Incoming Purchases (Inter-Company) Modal */}
      <IncomingPurchasesModal
        isOpen={isIncomingModalOpen}
        onClose={() => {
          setIsIncomingModalOpen(false);
          fetchIncomingPendingCount();
        }}
        onNotify={showToast}
        onAccepted={fetchIncomingPendingCount}
        onPendingCountChange={setIncomingPendingCount}
      />
    </section>
  );
};

export default PurchasesMobilePage;
