"use client";

import { LOCALES } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./LanguageSwitch.module.scss";

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, t, setLocale } = useI18n();

  return (
    <div className={`${styles.switch} ${className ?? ""}`} role="group" aria-label={t.language.label}>
      {LOCALES.map((item) => (
        <button
          key={item}
          type="button"
          lang={item}
          className={item === locale ? styles.active : undefined}
          aria-pressed={item === locale}
          title={t.language.names[item]}
          onClick={() => item !== locale && setLocale(item)}
        >
          {item.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
