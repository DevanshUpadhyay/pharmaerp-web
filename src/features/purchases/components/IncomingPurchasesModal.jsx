import { useState } from "react";
import { ArrowDownLeft } from "lucide-react";
import {
  UIButton,
  UIModal,
  UIModalBody,
  UIModalDescription,
  UIModalFooter,
  UIModalHeader,
  UIModalTitle,
} from "@/components/ui";
import { IncomingPurchasesSection } from "./IncomingPurchasesSection";

export const IncomingPurchasesModal = ({
  isOpen,
  onClose,
  onNotify,
  onAccepted,
  onPendingCountChange,
}) => {
  const [hasChildModalOpen, setHasChildModalOpen] = useState(false);

  if (!isOpen) return null;

  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      closeOnEsc={!hasChildModalOpen}
      closeOnBackdrop={!hasChildModalOpen}
    >
      <UIModalHeader>
        <div className="flex items-center gap-3 pr-8">
          <div className="size-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0 border border-primary/20">
            <ArrowDownLeft className="size-5" />
          </div>
          <div>
            <UIModalTitle>Incoming Purchases (Inter-Company)</UIModalTitle>
            <UIModalDescription>
              Review sale bills billed to your company by sister PharmaERP companies, view details, accept to create a Purchase Bill, or reject with a reason.
            </UIModalDescription>
          </div>
        </div>
      </UIModalHeader>

      <UIModalBody className="p-4 sm:p-5">
        <IncomingPurchasesSection
          embedded
          onNotify={onNotify}
          onAccepted={(bill) => {
            onAccepted?.(bill);
            onClose?.();
          }}
          onPendingCountChange={onPendingCountChange}
          onChildModalChange={setHasChildModalOpen}
        />
      </UIModalBody>

      <UIModalFooter className="flex items-center justify-end">
        <UIButton type="button" variant="ghost" onClick={onClose}>
          Close
        </UIButton>
      </UIModalFooter>
    </UIModal>
  );
};

export default IncomingPurchasesModal;

