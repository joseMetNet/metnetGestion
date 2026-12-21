"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { useI18n } from "@/i18n/I18nProvider";
import ui from "./ui.module.scss";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, onClose, children, footer, wide }: ModalProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className={ui.backdrop} onClick={onClose}>
      <div
        className={`${ui.modal} ${wide ? ui.modalWide : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={ui.modalHeader}>
          <h2 id="team-modal-title">{title}</h2>
          <button ref={closeRef} type="button" className={ui.iconButton} aria-label={t.team.close} onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className={ui.modalBody}>{children}</div>
        {footer && <div className={ui.modalFooter}>{footer}</div>}
      </div>
    </div>
  );
}
