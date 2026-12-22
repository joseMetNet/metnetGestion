"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ACCESS_LEVELS,
  emptyPermissions,
  MODULES,
  resolvePermissions,
  type AccessLevel,
  type PermissionOverrides,
  type Permissions,
  type RoleCode,
} from "@/lib/permissions";
import { getRoleName, type Role } from "@/lib/roles";
import type { TeamMember } from "@/types";
import { DeleteButton } from "@/components/delete-button/DeleteButton";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import styles from "./Team.module.scss";

interface ManageUserModalProps {
  member: TeamMember & { userId: number; roleCode: RoleCode };
  actorPermissions: Permissions;
  roles: Role[];
  assignableRoles: Role[];
  canManage: boolean;
  notice: string | null;
  onClose: () => void;
  onPasswordReset: (name: string, password: string) => void;
}

export function ManageUserModal({
  member,
  actorPermissions,
  roles,
  assignableRoles,
  canManage,
  notice,
  onClose,
  onPasswordReset,
}: ManageUserModalProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [overrides, setOverrides] = useState<PermissionOverrides>(member.overrides);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState<"role" | "status" | "permissions" | "password" | null>(null);

  const name = `${member.firstName} ${member.lastName}`;
  const currentRole = roles.find((role) => role.roleCode === member.roleCode);
  const defaults = currentRole?.permissions ?? emptyPermissions();
  const assignableCodes = new Set(assignableRoles.map((role) => role.roleCode));
  const effective = resolvePermissions(defaults, overrides);
  const roleOptions = !currentRole || assignableCodes.has(currentRole.roleCode) ? assignableRoles : [currentRole, ...assignableRoles];
  const hasChanges = MODULES.some((moduleCode) => overrides[moduleCode] !== member.overrides[moduleCode]);

  async function run(kind: NonNullable<typeof busy>, request: () => ReturnType<typeof sendJson>, success?: string) {
    setBusy(kind);
    setMessage(null);
    const response = await request();
    setBusy(null);
    if (!response.ok) {
      setMessage({ kind: "error", text: response.error ?? t.common.genericError });
      return false;
    }
    if (success) setMessage({ kind: "success", text: success });
    router.refresh();
    return true;
  }

  function changeRole(roleCode: string) {
    void run("role", () => sendJson(`/api/team/users/${member.userId}`, "PATCH", { roleCode }), t.team.saved);
  }

  function toggleStatus() {
    void run(
      "status",
      () => sendJson(`/api/team/users/${member.userId}`, "PATCH", { isActive: !member.isActive }),
      t.team.saved,
    );
  }

  function changeOverride(moduleCode: (typeof MODULES)[number], value: string) {
    setOverrides((current) => {
      const next = { ...current };
      if (value === "") delete next[moduleCode];
      else next[moduleCode] = Number(value) as AccessLevel;
      return next;
    });
  }

  function savePermissions() {
    void run("permissions", () => sendJson(`/api/team/users/${member.userId}/permissions`, "PUT", { overrides }), t.team.saved);
  }

  async function resetPassword() {
    setBusy("password");
    setMessage(null);
    const response = await sendJson<{ temporaryPassword: string }>(`/api/team/users/${member.userId}/password`, "POST");
    setBusy(null);
    if (response.ok && response.data) onPasswordReset(name, response.data.temporaryPassword);
    else setMessage({ kind: "error", text: response.error ?? t.common.genericError });
  }

  return (
    <Modal
      title={canManage ? t.team.manageTitle(name) : name}
      onClose={onClose}
      wide
      footer={
        canManage ? (
          <>
            <DeleteButton
              url={`/api/team/users/${member.userId}`}
              title={t.deletion.userTitle}
              message={t.deletion.userText(name)}
              className={`${ui.dangerButton} ${styles.footerStart}`}
              disabled={busy !== null}
              onDeleted={() => {
                onClose();
                router.refresh();
              }}
            />
            <button type="button" className={ui.secondaryButton} onClick={onClose}>
              {t.team.close}
            </button>
            <button
              type="button"
              className={ui.primaryButton}
              disabled={!hasChanges || busy !== null}
              onClick={savePermissions}
            >
              {busy === "permissions" ? t.team.saving : t.team.savePermissions}
            </button>
          </>
        ) : undefined
      }
    >
      <p className={styles.memberEmail}>{member.email}</p>
      {notice && <div className={ui.notice}>{notice}</div>}
      {message && (
        <div className={message.kind === "error" ? ui.alertError : ui.alertSuccess} role="status">
          {message.text}
        </div>
      )}

      <div className={styles.sectionGrid}>
        <section className={styles.section}>
          <h3>{t.team.roleSection}</h3>
          <select
            aria-label={t.team.roleSection}
            value={member.roleCode}
            disabled={!canManage || busy !== null}
            onChange={(event) => changeRole(event.target.value)}
          >
            {roleOptions.map((role) => (
              <option key={role.roleCode} value={role.roleCode} disabled={!assignableCodes.has(role.roleCode)}>
                {getRoleName(role, locale)}
              </option>
            ))}
          </select>
        </section>

        <section className={styles.section}>
          <h3>{t.team.statusSection}</h3>
          <div className={styles.statusRow}>
            <span className={`${styles.statusBadge} ${member.isActive ? styles.statusActive : styles.statusInactive}`}>
              {member.isActive ? t.team.active : t.team.inactive}
            </span>
            {canManage && (
              <button
                type="button"
                className={member.isActive ? ui.dangerButton : ui.secondaryButton}
                disabled={busy !== null}
                onClick={toggleStatus}
              >
                {member.isActive ? t.team.deactivate : t.team.activate}
              </button>
            )}
          </div>
          <span className={ui.hint}>{member.isActive ? t.team.activeText : t.team.inactiveText}</span>
        </section>
      </div>

      <section className={styles.section}>
        <h3>{t.team.permissionsSection}</h3>
        <p className={ui.hint}>{t.team.permissionsHint}</p>
        <div className={styles.permissions}>
          {MODULES.map((moduleCode) => {
            const override = overrides[moduleCode];
            const level = effective[moduleCode];
            return (
              <div key={moduleCode} className={styles.permissionRow}>
                <span className={styles.permissionName}>{t.modules[moduleCode]}</span>
                <span className={`${styles.levelBadge} ${styles[`level${level}`]}`}>{t.access[level]}</span>
                <select
                  aria-label={t.modules[moduleCode]}
                  value={override === undefined ? "" : String(override)}
                  disabled={!canManage || busy !== null}
                  onChange={(event) => changeOverride(moduleCode, event.target.value)}
                >
                  <option value="">{t.team.roleDefault(t.access[defaults[moduleCode]])}</option>
                  {ACCESS_LEVELS.map((option) => (
                    <option key={option} value={option} disabled={option > actorPermissions[moduleCode]}>
                      {t.access[option]}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </section>

      {canManage && (
        <section className={styles.section}>
          <h3>{t.team.passwordSection}</h3>
          <div className={styles.statusRow}>
            <span className={ui.hint}>{t.team.passwordHint}</span>
            <button type="button" className={ui.secondaryButton} disabled={busy !== null} onClick={resetPassword}>
              {t.team.resetPassword}
            </button>
          </div>
        </section>
      )}
    </Modal>
  );
}
