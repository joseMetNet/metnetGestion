"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRightIcon, EyeIcon, EyeOffIcon, LockIcon, MailIcon } from "@/components/icons";
import { AppSplash } from "@/components/page-loading/PageLoading";
import { useI18n } from "@/i18n/I18nProvider";
import styles from "./LoginForm.module.scss";

export function LoginForm() {
  const router = useRouter();
  const { t } = useI18n();
  const [error, setError] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEntering, setIsEntering] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (response.ok) {
        setIsEntering(true);
        router.replace("/");
        router.refresh();
        return;
      }
      const body: { error?: string } = await response.json();
      setError(body.error ?? t.common.genericError);
    } catch {
      setError(t.common.genericError);
    }
    setIsSubmitting(false);
  }

  return (
    <>
      {isEntering && <AppSplash overlay />}
      <form className={styles.form} method="post" onSubmit={handleSubmit}>
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor="email">{t.login.email}</label>
          <div className={styles.control}>
            <MailIcon />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder={t.login.emailPlaceholder}
              maxLength={254}
              required
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="password">{t.login.password}</label>
          <div className={styles.control}>
            <LockIcon />
            <input
              id="password"
              name="password"
              type={isPasswordVisible ? "text" : "password"}
              autoComplete="current-password"
              placeholder={t.login.passwordPlaceholder}
              maxLength={128}
              required
            />
            <button
              type="button"
              className={styles.reveal}
              aria-label={isPasswordVisible ? t.login.hidePassword : t.login.showPassword}
              onClick={() => setIsPasswordVisible(!isPasswordVisible)}
            >
              {isPasswordVisible ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>
        <button type="submit" className={styles.submit} disabled={isSubmitting}>
          {isSubmitting ? t.login.submitting : t.login.submit}
          {!isSubmitting && <ArrowRightIcon />}
        </button>
      </form>
    </>
  );
}
