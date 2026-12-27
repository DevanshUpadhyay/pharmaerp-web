import { useNavigate } from "react-router-dom";
import {
  Banknote,
  BookOpen,
  ExternalLink,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import {
  UIModal,
  UIModalHeader,
  UIModalTitle,
  UIModalDescription,
  UIModalBody,
  UIModalFooter,
  UIBadge,
  UIButton,
  UIKeyValueList,
  UIScrollableTableCard,
  UITableHeader,
  UITableBody,
  UITableRow,
  UITableHead,
  UITableCell,
  UITableEmpty,
} from "@/components/ui";
import { formatCurrency, formatISTDateTime } from "@/utils";
import { COMPANY_CASH_SOURCE_LABELS } from "../constants/companyCash.constant";

export const ViewCompanyCashTransactionDialog = ({ isOpen, onClose, transaction }) => {
  const navigate = useNavigate();
  if (!transaction) return null;

  const isCredit = transaction.direction === "CREDIT";
  const denoms = (transaction.denominations || [])
    .filter((d) => Number(d.quantity) > 0)
    .sort((a, b) => Number(b.denomination) - Number(a.denomination));
  const totalNotes = denoms.reduce((s, d) => s + Number(d.quantity || 0), 0);

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      mobileSheet
      className="flex flex-col rounded-3xl border border-border bg-surface shadow-2xl overflow-hidden font-sans"
    >
      <UIModalHeader className="shrink-0 border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center gap-2.5 pr-8">
          <UIModalTitle>Company Cash Transaction</UIModalTitle>
          {transaction.transactionNumber && (
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md border border-border bg-surface-alt text-text">
              {transaction.transactionNumber}
            </span>
          )}
          <UIBadge
            size="xs"
            color={isCredit ? "success" : "error"}
            variant="soft"
            icon={isCredit ? <ArrowDownLeft className="size-3" /> : <ArrowUpRight className="size-3" />}
          >
            {isCredit ? "CREDIT (IN)" : "DEBIT (OUT)"}
          </UIBadge>
          <UIBadge
            size="xs"
            color={transaction.status === "POSTED" ? "success" : "error"}
            variant="dot"
          >
            {transaction.status}
          </UIBadge>
        </div>
        <UIModalDescription>
          {COMPANY_CASH_SOURCE_LABELS[transaction.sourceType] || transaction.sourceType} ·{" "}
          {formatISTDateTime(transaction.transactionDate)}
        </UIModalDescription>
      </UIModalHeader>

      <UIModalBody className="p-6 space-y-4 overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <UIKeyValueList
            title="Transaction Overview"
            layout="bordered"
            size="sm"
            items={[
              {
                label: "Amount",
                value: `${isCredit ? "+" : "-"}${formatCurrency(transaction.amount || 0)}`,
                mono: true,
              },
              {
                label: "Source Type",
                value: COMPANY_CASH_SOURCE_LABELS[transaction.sourceType] || transaction.sourceType,
              },
              { label: "Reference #", value: transaction.referenceNumber || "—", mono: true },
              { label: "Branch Scope", value: transaction.branchId?.name || "Company HQ" },
              { label: "Narration", value: transaction.narration || "—" },
            ]}
          />

          <UIKeyValueList
            title="Ledger & Audit Trail"
            layout="bordered"
            size="sm"
            items={[
              {
                label: "Created By",
                value: transaction.createdBy?.fullName || transaction.createdBy?.name || "—",
              },
              {
                label: "Ledger Account",
                value: transaction.cashLedgerAccountId?.accountCode || "CCASH",
                mono: true,
              },
              {
                label: "Counterparty Account",
                value: transaction.counterpartyAccountId?.accountName || "—",
              },
              {
                label: "Journal Voucher",
                value: transaction.journalVoucherId?.voucherNumber || "—",
                mono: true,
              },
              {
                label: "Timestamp (IST)",
                value: formatISTDateTime(transaction.transactionDate),
                mono: true,
              },
            ]}
          />
        </div>

        <UIScrollableTableCard
          maxHeight="240px"
          header={
            <>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                <Banknote className="size-3.5 text-primary" />
                <span>Denomination Breakdown</span>
              </div>
              <span className="text-xs font-mono font-semibold text-text">
                {totalNotes} notes · {formatCurrency(transaction.amount || 0)}
              </span>
            </>
          }
        >
          <UITableHeader sticky>
            <UITableRow hoverable={false} className="border-b-0">
              <UITableHead className="py-2 px-4 text-[10.5px]">Note</UITableHead>
              <UITableHead align="center" className="py-2 px-4 text-[10.5px]">
                Quantity
              </UITableHead>
              <UITableHead align="right" className="py-2 px-4 text-[10.5px]">
                Subtotal
              </UITableHead>
            </UITableRow>
          </UITableHeader>
          <UITableBody>
            {denoms.length === 0 ? (
              <UITableEmpty
                colSpan={3}
                icon={<Banknote className="size-7 text-text-muted/60" />}
                title="No denomination details recorded"
              />
            ) : (
              denoms.map((d) => (
                <UITableRow key={d.denomination}>
                  <UITableCell mono className="py-2 px-4 text-xs font-bold">
                    ₹{d.denomination}
                  </UITableCell>
                  <UITableCell align="center" mono className="py-2 px-4 text-xs text-text-muted">
                    × {d.quantity}
                  </UITableCell>
                  <UITableCell align="right" mono className="py-2 px-4 text-xs font-bold">
                    {formatCurrency(d.subtotal || d.denomination * d.quantity)}
                  </UITableCell>
                </UITableRow>
              ))
            )}
          </UITableBody>
        </UIScrollableTableCard>
      </UIModalBody>

      <UIModalFooter className="shrink-0 justify-between">
        <div>
          {transaction.journalVoucherId?._id && (
            <UIButton
              type="button"
              size="sm"
              variant="outline"
              startIcon={<BookOpen className="size-3.5" />}
              endIcon={<ExternalLink className="size-3.5" />}
              onClick={() => {
                onClose?.();
                navigate(`/finance/journal-vouchers/${transaction.journalVoucherId._id}`);
              }}
            >
              Open Journal Voucher ({transaction.journalVoucherId.voucherNumber})
            </UIButton>
          )}
        </div>
        <UIButton variant="outline" size="sm" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};

export default ViewCompanyCashTransactionDialog;
