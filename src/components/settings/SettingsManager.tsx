"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { ProjectIcon, TeamIcon, UploadIcon } from "@/components/icons";
import { sendJson } from "@/components/ui/api";
import ui from "@/components/ui/ui.module.scss";
import { LOCALES } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import {
  APP_NAME_MAX_LENGTH,
  COMPANY_NAME_MAX_LENGTH,
  DEFAULT_PRIMARY_COLOR,
  detectLogoType,
  getLogoUrl,
  isReadableOnWhiteText,
  LOGO_CONTENT_TYPES,
  LOGO_MAX_BYTES,
  validateSettings,
  type AppSettings,
  type SettingsFieldErrors,
  type SettingsInput,
} from "@/lib/settings";
import styles from "./Settings.module.scss";

interface SettingsManagerProps {
  settings: AppSettings;
  canEdit: boolean;
}

type Status = { kind: "success" | "error"; message: string } | null;

const LOGO_MAX_KB = LOGO_MAX_BYTES / 1024;

export function SettingsManager({ settings, canEdit }: SettingsManagerProps) {
  const { t } = useI18n();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<SettingsInput>({
    appName: settings.appName,
    companyName: settings.companyName,
    primaryColor: settings.primaryColor,
    defaultLocale: settings.defaultLocale,
  });
  const [errors, setErrors] = useState<SettingsFieldErrors>({});
  const [status, setStatus] = useState<Status>(null);
  const [logoStatus, setLogoStatus] = useState<Status>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [logoAction, setLogoAction] = useState<"upload" | "remove" | null>(null);

  const logoUrl = getLogoUrl(settings);
  const previewColor = isReadableOnWhiteText(values.primaryColor.toUpperCase()) ? values.primaryColor : settings.primaryColor;
  const previewName = values.appName.trim() || settings.appName;
  const isDirty =
    values.appName !== settings.appName ||
    values.companyName !== settings.companyName ||
    values.primaryColor.toUpperCase() !== settings.primaryColor ||
    values.defaultLocale !== settings.defaultLocale;

  function update<K extends keyof SettingsInput>(key: K, value: SettingsInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setStatus(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving || !canEdit) return;
    const result = validateSettings(values, t.validation);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setIsSaving(true);
    setStatus(null);
    const response = await sendJson<SettingsInput>("/api/settings", "PUT", result.data);
    setIsSaving(false);

    if (!response.ok) {
      setErrors(response.fields ?? {});
      setStatus({ kind: "error", message: response.error ?? t.common.genericError });
      return;
    }
    setValues(result.data);
    setStatus({ kind: "success", message: t.settings.saved });
    router.refresh();
  }

  async function handleLogoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLogoStatus(null);

    if (file.size > LOGO_MAX_BYTES) {
      setLogoStatus({ kind: "error", message: t.validation.logoTooLarge(LOGO_MAX_KB) });
      return;
    }
    if (!detectLogoType(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) {
      setLogoStatus({ kind: "error", message: t.validation.logoType });
      return;
    }

    const body = new FormData();
    body.append("logo", file);
    setLogoAction("upload");
    const response = await fetch("/api/settings/logo", { method: "PUT", body }).catch(() => null);
    const payload: { error?: string } | null = await response?.json().catch(() => null);
    setLogoAction(null);

    if (!response?.ok) {
      setLogoStatus({ kind: "error", message: payload?.error ?? t.common.genericError });
      return;
    }
    setLogoStatus({ kind: "success", message: t.settings.logoSaved });
    router.refresh();
  }

  async function removeLogo() {
    setLogoStatus(null);
    setLogoAction("remove");
    const response = await sendJson("/api/settings/logo", "DELETE");
    setLogoAction(null);
    if (!response.ok) {
      setLogoStatus({ kind: "error", message: response.error ?? t.common.genericError });
      return;
    }
    setLogoStatus({ kind: "success", message: t.settings.logoRemoved });
    router.refresh();
  }

  const alert = (value: Status) =>
    value && (
      <div className={value.kind === "success" ? ui.alertSuccess : ui.alertError} role={value.kind === "error" ? "alert" : "status"}>
        {value.message}
      </div>
    );

  const textField = (key: "appName" | "companyName", label: string, hint: string, maxLength: number) => (
    <div className={ui.field}>
      <label htmlFor={`settings-${key}`}>{label}</label>
      <input
        id={`settings-${key}`}
        value={values[key]}
        maxLength={maxLength}
        disabled={!canEdit}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={`settings-${key}-hint`}
        onChange={(event) => update(key, event.target.value)}
      />
      {errors[key] ? (
        <span className={ui.fieldError}>{errors[key]}</span>
      ) : (
        <span id={`settings-${key}-hint`} className={ui.hint}>
          {hint}
        </span>
      )}
    </div>
  );

  return (
    <div className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.settings.title}</h1>
          <p className={ui.subtitle}>{t.settings.subtitle}</p>
        </div>
      </div>

      {!canEdit && <div className={ui.notice}>{t.settings.readOnly}</div>}

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.panel} aria-labelledby="settings-brand">
            <h2 id="settings-brand" className={styles.panelTitle}>
              {t.settings.brandSection}
            </h2>
            <form className={ui.form} onSubmit={handleSubmit} noValidate>
              {textField("appName", t.settings.appName, t.settings.appNameHint, APP_NAME_MAX_LENGTH)}
              {textField("companyName", t.settings.companyName, t.settings.companyNameHint, COMPANY_NAME_MAX_LENGTH)}

              <div className={ui.field}>
                <label htmlFor="settings-primaryColor">{t.settings.primaryColor}</label>
                <div className={styles.colorRow}>
                  <input
                    type="color"
                    className={styles.colorSwatch}
                    value={/^#[0-9a-fA-F]{6}$/.test(values.primaryColor) ? values.primaryColor : settings.primaryColor}
                    disabled={!canEdit}
                    aria-label={t.settings.primaryColor}
                    onChange={(event) => update("primaryColor", event.target.value.toUpperCase())}
                  />
                  <input
                    id="settings-primaryColor"
                    className={styles.colorText}
                    value={values.primaryColor}
                    maxLength={7}
                    spellCheck={false}
                    disabled={!canEdit}
                    aria-invalid={errors.primaryColor ? true : undefined}
                    onChange={(event) => update("primaryColor", event.target.value.toUpperCase())}
                  />
                  {canEdit && values.primaryColor.toUpperCase() !== DEFAULT_PRIMARY_COLOR && (
                    <button type="button" className={ui.linkButton} onClick={() => update("primaryColor", DEFAULT_PRIMARY_COLOR)}>
                      {t.settings.resetColor}
                    </button>
                  )}
                </div>
                {errors.primaryColor ? (
                  <span className={ui.fieldError}>{errors.primaryColor}</span>
                ) : (
                  <span className={ui.hint}>{t.settings.primaryColorHint}</span>
                )}
              </div>

              <div className={ui.field}>
                <label htmlFor="settings-defaultLocale">{t.settings.defaultLocale}</label>
                <select
                  id="settings-defaultLocale"
                  value={values.defaultLocale}
                  disabled={!canEdit}
                  onChange={(event) => update("defaultLocale", event.target.value as SettingsInput["defaultLocale"])}
                >
                  {LOCALES.map((locale) => (
                    <option key={locale} value={locale}>
                      {t.language.names[locale]}
                    </option>
                  ))}
                </select>
                <span className={ui.hint}>{t.settings.defaultLocaleHint}</span>
              </div>

              {alert(status)}

              {canEdit && (
                <div className={styles.formActions}>
                  <button type="submit" className={ui.primaryButton} disabled={isSaving || !isDirty}>
                    {isSaving ? t.settings.saving : t.settings.save}
                  </button>
                </div>
              )}
            </form>
          </section>

          <section className={styles.panel} aria-labelledby="settings-logo">
            <h2 id="settings-logo" className={styles.panelTitle}>
              {t.settings.logoSection}
            </h2>
            <div className={styles.logoRow}>
              <div className={styles.logoBox}>
                <BrandMark appName={settings.appName} logoUrl={logoUrl} size={72} />
              </div>
              <div className={styles.logoInfo}>
                <p className={ui.hint}>{logoUrl ? t.settings.logoHint(LOGO_MAX_KB) : t.settings.noLogo}</p>
                {!logoUrl && <p className={ui.hint}>{t.settings.logoHint(LOGO_MAX_KB)}</p>}
                {canEdit && (
                  <div className={styles.logoActions}>
                    <input
                      ref={fileInput}
                      type="file"
                      accept={LOGO_CONTENT_TYPES.join(",")}
                      className={styles.fileInput}
                      onChange={handleLogoSelected}
                      aria-label={t.settings.uploadLogo}
                    />
                    <button
                      type="button"
                      className={ui.secondaryButton}
                      disabled={logoAction !== null}
                      onClick={() => fileInput.current?.click()}
                    >
                      <UploadIcon size={16} />
                      {logoAction === "upload" ? t.settings.uploading : logoUrl ? t.settings.changeLogo : t.settings.uploadLogo}
                    </button>
                    {logoUrl && (
                      <button type="button" className={ui.linkButton} disabled={logoAction !== null} onClick={removeLogo}>
                        {logoAction === "remove" ? t.settings.removing : t.settings.removeLogo}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            {alert(logoStatus)}
          </section>
        </div>

        <aside className={`${styles.panel} ${styles.preview}`} aria-labelledby="settings-preview">
          <h2 id="settings-preview" className={styles.panelTitle}>
            {t.settings.previewSection}
          </h2>
          <div
            className={styles.previewFrame}
            style={
              {
                "--primary": `color-mix(in srgb, ${previewColor} var(--preview-strength), #fff)`,
                "--primary-soft": `color-mix(in srgb, ${previewColor} var(--preview-soft), var(--surface))`,
              } as CSSProperties
            }
          >
            <div className={styles.previewBrand}>
              <BrandMark appName={previewName} logoUrl={logoUrl} size={32} />
              <span>{previewName}</span>
            </div>
            <div className={`${styles.previewNav} ${styles.previewNavActive}`}>
              <ProjectIcon size={16} />
              {t.settings.previewNav}
            </div>
            <div className={styles.previewNav}>
              <TeamIcon size={16} />
              {t.nav.team}
            </div>
            <div className={styles.previewActions}>
              <span className={styles.previewButton}>{t.settings.previewButton}</span>
              <span className={styles.previewLink}>{t.settings.previewLink}</span>
            </div>
          </div>
          <p className={styles.previewFooter}>
            © {new Date().getFullYear()} {values.companyName.trim() || settings.companyName} · {previewName}
          </p>
        </aside>
      </div>
    </div>
  );
}
