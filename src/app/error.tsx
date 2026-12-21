"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./status.module.scss";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const { t } = useI18n();

  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className={styles.status} role="alert">
      <h1>{t.status.errorTitle}</h1>
      <p>{t.status.errorText}</p>
      <button type="button" onClick={retry}>
        {t.status.tryAgain}
      </button>
    </div>
  );
}
