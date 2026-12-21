"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./PageLoading.module.scss";

const CARD_COUNT = 4;
const ROW_COUNT = 6;

export function PageLoading() {
  const { t } = useI18n();
  return (
    <div className={styles.page} role="status" aria-live="polite" aria-label={t.loading.label}>
      <div className={styles.indicator}>
        <span className={styles.spinner} aria-hidden="true" />
        {t.loading.message}
      </div>

      <div className={styles.skeleton} aria-hidden="true">
        <div className={styles.header}>
          <span className={`${styles.bone} ${styles.titleBone}`} />
          <span className={`${styles.bone} ${styles.subtitleBone}`} />
        </div>
        <div className={styles.cards}>
          {Array.from({ length: CARD_COUNT }, (_, index) => (
            <div key={index} className={styles.card}>
              <span className={`${styles.bone} ${styles.smallBone}`} />
              <span className={`${styles.bone} ${styles.numberBone}`} />
            </div>
          ))}
        </div>
        <div className={styles.table}>
          {Array.from({ length: ROW_COUNT }, (_, index) => (
            <div key={index} className={styles.row}>
              <span className={`${styles.bone} ${styles.cellWide}`} />
              <span className={`${styles.bone} ${styles.cell}`} />
              <span className={`${styles.bone} ${styles.cell}`} />
              <span className={`${styles.bone} ${styles.cellSmall}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppSplash({ overlay = false }: { overlay?: boolean }) {
  const { t } = useI18n();
  const splash = (
    <div
      className={`${styles.splash} ${overlay ? styles.splashOverlay : ""}`}
      role="status"
      aria-live="polite"
      aria-label={t.loading.label}
    >
      <div className={styles.splashMark} aria-hidden="true">
        <span className={styles.splashRing} />
        <Image src="/icon.svg" alt="" width={44} height={44} className={styles.splashLogo} unoptimized priority />
      </div>
      <p className={styles.splashText}>{t.loading.message}</p>
    </div>
  );
  return overlay && typeof document !== "undefined" ? createPortal(splash, document.body) : splash;
}
