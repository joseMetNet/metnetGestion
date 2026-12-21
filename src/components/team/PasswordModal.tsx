"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import styles from "./Team.module.scss";

interface PasswordModalProps {
  name: string;
  password: string;
  onClose: () => void;
}

export function PasswordModal({ name, password, onClose }: PasswordModalProps) {
  const { t } = useI18n();
  const [isCopied, setIsCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(password).catch(() => undefined);
    setIsCopied(true);
  }

  return (
    <Modal
      title={t.team.passwordTitle}
      onClose={onClose}
      footer={
        <button type="button" className={ui.primaryButton} onClick={onClose}>
          {t.team.done}
        </button>
      }
    >
      <p className={ui.hint}>{t.team.passwordText(name)}</p>
      <div className={styles.passwordBox}>
        <code>{password}</code>
        <button type="button" className={ui.secondaryButton} onClick={copy}>
          {isCopied ? t.team.copied : t.team.copy}
        </button>
      </div>
    </Modal>
  );
}
