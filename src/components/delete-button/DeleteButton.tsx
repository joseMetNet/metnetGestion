"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TrashIcon } from "@/components/icons";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";

const DeleteAccessContext = createContext(false);

export function DeleteAccessProvider({ canDelete, children }: { canDelete: boolean; children: ReactNode }) {
  return <DeleteAccessContext.Provider value={canDelete}>{children}</DeleteAccessContext.Provider>;
}

export function useCanDelete(): boolean {
  return useContext(DeleteAccessContext);
}

interface DeleteButtonProps {
  url: string;
  title: string;
  message: string;
  onDeleted: () => void;
  label?: string;
  iconOnly?: boolean;
  className?: string;
  disabled?: boolean;
}

export function DeleteButton({ url, title, message, onDeleted, label, iconOnly, className, disabled }: DeleteButtonProps) {
  const { t } = useI18n();
  const canDelete = useCanDelete();
  const [isOpen, setIsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = useCallback(() => {
    setIsOpen(false);
    setError("");
  }, []);

  if (!canDelete) return null;

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    const response = await sendJson(url, "DELETE");
    setBusy(false);
    if (!response.ok) {
      setError(response.error ?? t.common.genericError);
      return;
    }
    setIsOpen(false);
    onDeleted();
  }

  const text = label ?? t.deletion.delete;

  return (
    <>
      <button
        type="button"
        className={className ?? ui.dangerButton}
        aria-label={iconOnly ? title : undefined}
        title={iconOnly ? title : undefined}
        disabled={disabled}
        onClick={() => setIsOpen(true)}
      >
        <TrashIcon size={iconOnly ? 14 : 15} />
        {!iconOnly && text}
      </button>
      {isOpen &&
        createPortal(
          <Modal
            title={title}
            onClose={close}
            footer={
              <>
                <button type="button" className={ui.secondaryButton} onClick={close}>
                  {t.deletion.cancel}
                </button>
                <button type="button" className={ui.dangerButton} disabled={busy} onClick={confirm}>
                  {busy ? t.deletion.deleting : t.deletion.confirm}
                </button>
              </>
            }
          >
            <p>{message}</p>
            <p className={ui.hint}>{t.deletion.hint}</p>
            {error && (
              <div className={ui.alertError} role="alert">
                {error}
              </div>
            )}
          </Modal>,
          document.body,
        )}
    </>
  );
}
