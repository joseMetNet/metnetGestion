"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { DownloadIcon, TrashIcon } from "@/components/icons";
import { sendForm, sendJson } from "@/components/ui/api";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ATTACHMENTS_PER_TASK,
  formatFileSize,
  getAttachmentKind,
  type TaskAttachment,
  type TaskAttachmentList,
} from "@/lib/task-attachments";
import { AttachmentPicker } from "./AttachmentPicker";
import { FileBadge } from "./FileBadge";
import styles from "./TaskAttachments.module.scss";

interface TaskAttachmentsProps {
  taskId: number;
  timeZone: string;
}

export function TaskAttachments({ taskId, timeZone }: TaskAttachmentsProps) {
  const { t } = useI18n();
  const labels = t.attachments;
  const [list, setList] = useState<TaskAttachmentList | null>(null);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void sendJson<TaskAttachmentList>(`/api/tasks/${taskId}/attachments`, "GET").then((response) => {
      if (!active) return;
      if (response.ok && response.data) setList(response.data);
      else setLoadError(response.error ?? t.common.genericError);
    });
    return () => {
      active = false;
    };
  }, [taskId, t]);

  const url = (item: TaskAttachment) => `/api/tasks/${taskId}/attachments/${item.attachmentId}`;
  const uploadedAt = (value: string) =>
    new Date(value).toLocaleString(t.dateLocale, { timeZone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  async function upload() {
    if (pending.length === 0) return;
    setIsUploading(true);
    setError("");
    const form = new FormData();
    pending.forEach((file) => form.append("files", file));
    const response = await sendForm<TaskAttachmentList>(`/api/tasks/${taskId}/attachments`, "POST", form);
    setIsUploading(false);
    if (!response.ok || !response.data) {
      setError(response.error ?? t.common.genericError);
      return;
    }
    setList(response.data);
    setPending([]);
  }

  async function remove(item: TaskAttachment) {
    if (!window.confirm(labels.confirmDelete(item.fileName))) return;
    setRemovingId(item.attachmentId);
    setError("");
    const response = await sendJson<TaskAttachmentList>(url(item), "DELETE");
    setRemovingId(null);
    if (!response.ok || !response.data) {
      setError(response.error ?? t.common.genericError);
      return;
    }
    setList(response.data);
  }

  const attachments = list?.attachments ?? [];
  const remaining = ATTACHMENTS_PER_TASK - attachments.length;

  return (
    <section className={styles.section} aria-labelledby={`attachments-${taskId}`}>
      <h3 id={`attachments-${taskId}`} className={styles.title}>
        {labels.title}
        {list && <span className={styles.count}>{attachments.length}</span>}
      </h3>

      {loadError && <div className={ui.alertError}>{loadError}</div>}
      {!list && !loadError && <p className={ui.hint}>{labels.loading}</p>}
      {list && attachments.length === 0 && <p className={ui.hint}>{labels.none}</p>}

      {attachments.length > 0 && (
        <ul className={styles.grid}>
          {attachments.map((item) => {
            const isImage = getAttachmentKind(item.contentType) === "image";
            return (
              <li key={item.attachmentId} className={styles.card}>
                <a
                  href={url(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.preview}
                  aria-label={labels.open(item.fileName)}
                >
                  {isImage ? (
                    <Image src={url(item)} alt={item.fileName} fill sizes="160px" unoptimized />
                  ) : (
                    <FileBadge contentType={item.contentType} />
                  )}
                </a>
                <div className={styles.cardBody}>
                  <span className={styles.fileName} title={item.fileName}>
                    {item.fileName}
                  </span>
                  <span className={styles.fileMeta}>
                    {formatFileSize(item.sizeBytes, t.dateLocale)} · {uploadedAt(item.uploadedAt)}
                  </span>
                  {item.uploadedByName && <span className={styles.fileMeta}>{item.uploadedByName}</span>}
                </div>
                <div className={styles.cardActions}>
                  <a
                    href={url(item)}
                    download={item.fileName}
                    className={styles.iconAction}
                    aria-label={labels.download(item.fileName)}
                    title={labels.download(item.fileName)}
                  >
                    <DownloadIcon size={14} />
                  </a>
                  {item.canDelete && (
                    <button
                      type="button"
                      className={`${styles.iconAction} ${styles.iconDanger}`}
                      aria-label={labels.delete(item.fileName)}
                      title={labels.delete(item.fileName)}
                      disabled={removingId !== null}
                      onClick={() => void remove(item)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {error && <div className={ui.alertError}>{error}</div>}

      {list?.canAttach && remaining > 0 && (
        <div className={styles.uploadArea}>
          <AttachmentPicker files={pending} maxFiles={remaining} disabled={isUploading} onChange={setPending} onError={setError} />
          {pending.length > 0 && (
            <div className={styles.uploadActions}>
              <button type="button" className={ui.primaryButton} disabled={isUploading} onClick={() => void upload()}>
                {isUploading ? labels.uploading : labels.upload(pending.length)}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
