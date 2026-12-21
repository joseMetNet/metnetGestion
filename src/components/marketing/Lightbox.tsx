"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "@/components/icons";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./Marketing.module.scss";

export interface LightboxImage {
  url: string;
  name: string;
}

interface LightboxProps {
  images: LightboxImage[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

export function Lightbox({ images, index, onIndexChange, onClose }: LightboxProps) {
  const { t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  const image = images[index];
  const hasMany = images.length > 1;

  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && hasMany) onIndexChange((index - 1 + images.length) % images.length);
      if (event.key === "ArrowRight" && hasMany) onIndexChange((index + 1) % images.length);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [hasMany, images.length, index, onClose, onIndexChange]);

  if (!image) return null;

  return (
    <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label={image.name} onClick={onClose}>
      <div className={styles.lightboxBar} onClick={(event) => event.stopPropagation()}>
        <span className={styles.lightboxName}>{image.name}</span>
        {hasMany && <span>{t.marketing.imagePosition(index + 1, images.length)}</span>}
        <button ref={closeRef} type="button" className={styles.lightboxButton} aria-label={t.common.close} onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>
      <div className={styles.lightboxStage}>
        <Image
          key={image.url}
          src={image.url}
          alt={image.name}
          fill
          sizes="100vw"
          unoptimized
          className={styles.lightboxImage}
          onClick={(event) => event.stopPropagation()}
        />
      </div>
      {hasMany && (
        <>
          <button
            type="button"
            className={`${styles.lightboxButton} ${styles.lightboxPrev}`}
            aria-label={t.marketing.previous}
            onClick={(event) => {
              event.stopPropagation();
              onIndexChange((index - 1 + images.length) % images.length);
            }}
          >
            <ChevronLeftIcon size={22} />
          </button>
          <button
            type="button"
            className={`${styles.lightboxButton} ${styles.lightboxNext}`}
            aria-label={t.marketing.next}
            onClick={(event) => {
              event.stopPropagation();
              onIndexChange((index + 1) % images.length);
            }}
          >
            <ChevronRightIcon size={22} />
          </button>
        </>
      )}
    </div>
  );
}
