import type { ReactNode } from "react";

import { Button, Modal } from "@heroui/react";

import { useT } from "@/i18n/language.tsx";

export interface ConfirmModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 說明會發生什麼事。 */
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
}

/** 清空課表、清空收藏這類會抹掉 localStorage 且無法復原的動作，先確認再執行。 */
export const ConfirmModal = ({
  isOpen,
  onOpenChange,
  title,
  children,
  confirmLabel,
  onConfirm,
}: ConfirmModalProps) => {
  const t = useT();

  return (
    <Modal>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>{title}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-muted">{children}</p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                {t("取消", "Cancel")}
              </Button>
              <Button
                variant="danger"
                onPress={() => {
                  onConfirm();
                  onOpenChange(false);
                }}
              >
                {confirmLabel}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};

export default ConfirmModal;
