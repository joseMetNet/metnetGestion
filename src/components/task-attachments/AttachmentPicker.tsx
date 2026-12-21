"use client";

import { useRef, useState, type DragEvent } from "react";
import { CloseIcon, PaperclipIcon } from "@/components/icons";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_MB,
  ATTACHMENT_SNIFF_BYTES,
  detectAttachmentType,
  formatFileSize,
} from "@/lib/task-attachments";
import { FileBadge } from "./FileBadge";
import styles from "./TaskAttachments.module.scss";

interface AttachmentPickerProps {
  files: File[];
  maxFiles: number;
  disabled?: boolean;
  onChange: (files: File[]) => void;
  onError: (message: string) => void;
}

export async function getFileType(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, ATTACHMENT_SNIFF_BYTES).arrayBuffer());
  return detectAttachmentType(file.name, head);
}

export function AttachmentPicker({ files, maxFiles, disabled, onChange, onError }: AttachmentPickerProps) {
  const { t } = useI18n();
  const labels = t.attachments;
  const input = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [types, setTypes] = useState<Map<File, string>>(new Map());

  async function addFiles(selected: File[]) {
    if (selected.length === 0) return;
    const accepted: File[] = [];
    const nextTypes = new Map(types);
    for (const file of selected) {
      if (file.size === 0) return onError(labels.empty(file.name));
      if (file.size > ATTACHMENT_MAX_BYTES) return onError(labels.tooLarge(file.name, ATTACHMENT_MAX_MB));
      const type = await getFileType(file);
      if (!type) return onError(labels.type(file.name));
      nextTypes.set(file, type);
      accepted.push(file);
    }
    if (files.length + accepted.length > maxFiles) return onError(labels.limit(maxFiles));
    onError("");
    setTypes(nextTypes);
    onChange([...files, ...accepted]);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    if (!disabled) void addFiles([...event.dataTransfer.files]);
  }

  const isFull = files.length >= maxFiles;

  return (
    <div className={styles.picker}>
      {!isFull && (
        <button
          type="button"
          className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ""}`}
          disabled={disabled}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <PaperclipIcon size={20} />
          <span>{isDragging ? labels.dropActive : labels.drop}</span>
          <small>{labels.hint(maxFiles, ATTACHMENT_MAX_MB)}</small>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        multiple
        hidden
        aria-label={labels.add}
        onChange={(event) => {
          const selected = [...(event.target.files ?? [])];
          event.target.value = "";
          void addFiles(selected);
        }}
      />
      {files.length > 0 && (
        <ul className={styles.pendingList}>
          {files.map((file, index) => (
            <li key={`${file.name}-${file.size}-${index}`} className={styles.pendingItem}>
              <FileBadge contentType={types.get(file) ?? ""} />
              <span className={styles.fileName} title={file.name}>
                {file.name}
              </span>
              <span className={styles.fileMeta}>{formatFileSize(file.size, t.dateLocale)}</span>
              <button
                type="button"
                className={styles.iconAction}
                aria-label={labels.remove(file.name)}
                title={labels.remove(file.name)}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, position) => position !== index))}
              >
                <CloseIcon size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
