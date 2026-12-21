"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileIcon, UploadIcon } from "@/components/icons";
import { sendForm, sendJson } from "@/components/ui/api";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { detectDocumentType, DOCUMENT_CONTENT_TYPES, DOCUMENT_MAX_BYTES, type AttachedDocument } from "@/lib/finance";
import styles from "./Finance.module.scss";

interface DocumentFieldProps {
  url: string;
  document: AttachedDocument | null;
  canEdit: boolean;
  onChanged?: () => void;
}

export const DOCUMENT_MAX_MB = DOCUMENT_MAX_BYTES / 1024 / 1024;

export async function checkDocument(file: File, messages: { documentTooLarge: (mb: number) => string; documentType: string }) {
  if (file.size > DOCUMENT_MAX_BYTES) return messages.documentTooLarge(DOCUMENT_MAX_MB);
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return detectDocumentType(signature) ? null : messages.documentType;
}

export function uploadDocumentFile(url: string, file: File) {
  const body = new FormData();
  body.append("document", file, file.name);
  return sendForm(url, "PUT", body);
}

export function DocumentField({ url, document, canEdit, onChanged }: DocumentFieldProps) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  function done(text: string) {
    setMessage({ kind: "success", text });
    onChanged?.();
    router.refresh();
  }

  async function upload(file: File) {
    setMessage(null);
    const problem = await checkDocument(file, t.validation);
    if (problem) return setMessage({ kind: "error", text: problem });
    setBusy("upload");
    const response = await uploadDocumentFile(url, file);
    setBusy(null);
    if (!response.ok) return setMessage({ kind: "error", text: response.error ?? t.common.genericError });
    done(t.finance.documentSaved);
  }

  async function remove() {
    setMessage(null);
    setBusy("remove");
    const response = await sendJson(url, "DELETE");
    setBusy(null);
    if (!response.ok) return setMessage({ kind: "error", text: response.error ?? t.common.genericError });
    done(t.finance.documentRemoved);
  }

  return (
    <div className={ui.field}>
      <div className={styles.document}>
        {document ? (
          <span className={styles.documentName}>
            <FileIcon size={18} />
            <span title={document.name}>{document.name}</span>
          </span>
        ) : (
          <span className={styles.documentEmpty}>
            {t.finance.noDocument} {canEdit && t.finance.documentHint(DOCUMENT_MAX_MB)}
          </span>
        )}
        <div className={styles.documentActions}>
          {document && (
            <a className={ui.linkButton} href={url} target="_blank" rel="noopener noreferrer">
              {t.finance.viewDocument}
            </a>
          )}
          {canEdit && (
            <>
              <input
                ref={input}
                type="file"
                hidden
                accept={DOCUMENT_CONTENT_TYPES.join(",")}
                aria-label={t.finance.attachDocument}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void upload(file);
                }}
              />
              <button type="button" className={ui.secondaryButton} disabled={busy !== null} onClick={() => input.current?.click()}>
                <UploadIcon size={15} />
                {busy === "upload" ? t.finance.uploading : document ? t.finance.replaceDocument : t.finance.attachDocument}
              </button>
              {document && (
                <button type="button" className={ui.linkButton} disabled={busy !== null} onClick={remove}>
                  {t.finance.removeDocument}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {message && (
        <div className={message.kind === "error" ? ui.alertError : ui.alertSuccess} role={message.kind === "error" ? "alert" : "status"}>
          {message.text}
        </div>
      )}
    </div>
  );
}
