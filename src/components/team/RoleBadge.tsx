"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { getRoleLabel, getRoleName, type RoleIdentity } from "@/lib/roles";
import styles from "./Team.module.scss";

export function RoleBadge({ role, full = false }: { role: RoleIdentity; full?: boolean }) {
  const { t, locale } = useI18n();
  const name = getRoleName(role, locale);
  return (
    <span className={`${styles.roleBadge} ${styles[`tier${role.tier}`]}`} title={name}>
      {full ? name : getRoleLabel(role, locale, t.roleTiers)}
    </span>
  );
}
