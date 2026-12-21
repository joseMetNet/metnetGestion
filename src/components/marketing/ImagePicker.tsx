"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { CloseIcon, ImageIcon } from "@/components/icons";
import { useI18n } from "@/i18n/I18nProvider";
import { INCIDENT_IMAGE_MAX_BYTES } from "@/lib/incident-validation";
import { detectImageType, IMAGE_CONTENT_TYPES, IMAGE_SIGNATURE_BYTES } from "@/lib/images";
import styles from "./Marketing.module.scss";

interface ImagePickerProps {
  files: File[];
  maxFiles: number;
  disabled?: boolean;
  onChange: (files: File[]) => void;
  onError: (message: string) => void;
}

const MAX_MB = INCIDENT_IMAGE_MAX_BYTES / 1024 / 1024;

export function ImagePicker({ files, maxFiles, disabled, onChange, onError }: ImagePickerProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const previews = useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);

  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews]);

  async function addFiles(selected: File[]) {
    if (selected.length === 0) return;
    const accepted: File[] = [];
    for (const file of selected) {
      if (file.size > INCIDENT_IMAGE_MAX_BYTES) return onError(t.validation.imageTooLarge(file.name, MAX_MB));
      const signature = new Uint8Array(await file.slice(0, IMAGE_SIGNATURE_BYTES).arrayBuffer());
      if (!detectImageType(signature)) return onError(t.validation.imageType(file.name));
      accepted.push(file);
    }
    if (files.length + accepted.length > maxFiles) return onError(t.validation.imagesLimit(maxFiles));
    onError("");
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
          <ImageIcon size={22} />
          <span>{isDragging ? t.marketing.dropImagesActive : t.marketing.dropImages}</span>
          <small>{t.marketing.imagesHint(maxFiles, MAX_MB)}</small>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_CONTENT_TYPES.join(",")}
        multiple
        hidden
        aria-label={t.marketing.addImages}
        onChange={(event) => {
          const selected = [...(event.target.files ?? [])];
          event.target.value = "";
          void addFiles(selected);
        }}
      />
      {previews.length > 0 && (
        <ul className={styles.pickerList}>
          {previews.map(({ file, url }, index) => (
            <li key={url} className={styles.pickerItem}>
              <Image src={url} alt={file.name} fill sizes="96px" unoptimized />
              <button
                type="button"
                className={styles.pickerRemove}
                aria-label={t.marketing.removeImage(file.name)}
                title={t.marketing.removeImage(file.name)}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, position) => position !== index))}
              >
                <CloseIcon size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
