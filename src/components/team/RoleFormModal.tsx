"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCanDelete } from "@/components/delete-button/DeleteButton";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ACCESS_LEVELS,
  emptyPermissions,
  isWithin,
  MODULES,
  type AccessLevel,
  type ModuleCode,
  type Permissions,
} from "@/lib/permissions";
import {
  getRoleName,
  OWNER_ROLE,
  ROLE_NAME_MAX_LENGTH,
  ROLE_TIERS,
  validateRole,
  type Role,
  type RoleFieldErrors,
  type RoleTier,
} from "@/lib/roles";
import styles from "./Team.module.scss";

export interface RoleActor {
  roleCode: string;
  roleTier: RoleTier;
  permissions: Permissions;
}

interface RoleFormModalProps {
  role: Role | null;
  actor: RoleActor;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function RoleFormModal({ role, actor, canEdit, onClose, onSaved }: RoleFormModalProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState({
    nameEs: role?.nameEs ?? "",
    nameEn: role?.nameEn ?? "",
    tier: role?.tier ?? ("Member" as RoleTier),
    hasDeveloperProfile: role?.hasDeveloperProfile ?? false,
    permissions: role?.permissions ?? emptyPermissions(),
  });
  const [errors, setErrors] = useState<RoleFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const isOwner = role?.roleCode === OWNER_ROLE;
  const isOwn = role?.roleCode === actor.roleCode;
  const isManageable =
    canEdit && (!role || (isWithin(role.permissions, actor.permissions) && (role.tier !== "SuperAdmin" || actor.roleTier === "SuperAdmin")));
  const accessLocked = !isManageable || isOwner || isOwn;
  const tierLocked = accessLocked || Boolean(role && role.userCount > 0);
  const canDeleteRecords = useCanDelete();
  const canDelete = Boolean(canDeleteRecords && role && isManageable && !role.isSystem && role.userCount === 0);
  const notice = !canEdit
    ? null
    : !isManageable
      ? t.roleManager.notManageable
      : isOwner
        ? t.roleManager.ownerLocked
        : isOwn
          ? t.roleManager.ownRoleNotice
          : null;

  function update<K extends "nameEs" | "nameEn" | "tier">(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function updateLevel(moduleCode: ModuleCode, level: AccessLevel) {
    setValues((current) => ({ ...current, permissions: { ...current.permissions, [moduleCode]: level } }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || !isManageable) return;
    const result = validateRole(values, t.validation);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    setBusy("save");
    setFormError("");
    const response = role
      ? await sendJson(`/api/team/roles/${encodeURIComponent(role.roleCode)}`, "PATCH", result.data)
      : await sendJson("/api/team/roles", "POST", result.data);
    setBusy(null);
    if (!response.ok) {
      setErrors(response.fields ?? {});
      setFormError(response.error ?? t.common.genericError);
      return;
    }
    router.refresh();
    onSaved(role ? t.roleManager.saved : t.roleManager.created);
  }

  async function handleDelete() {
    if (!role || busy) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setBusy("delete");
    setFormError("");
    const response = await sendJson(`/api/team/roles/${encodeURIComponent(role.roleCode)}`, "DELETE");
    setBusy(null);
    if (!response.ok) {
      setConfirmingDelete(false);
      setFormError(response.error ?? t.common.genericError);
      return;
    }
    router.refresh();
    onSaved(t.roleManager.deleted);
  }

  const title = role ? (isManageable ? t.roleManager.editTitle(getRoleName(role, locale)) : getRoleName(role, locale)) : t.roleManager.createTitle;

  return (
    <Modal
      title={title}
      onClose={onClose}
      wide
      footer={
        isManageable ? (
          <>
            {canDelete && (
              <button type="button" className={`${ui.dangerButton} ${styles.footerStart}`} disabled={busy !== null} onClick={handleDelete}>
                {busy === "delete" ? t.roleManager.deleting : confirmingDelete ? t.roleManager.confirmDelete : t.roleManager.deleteRole}
              </button>
            )}
            <button type="button" className={ui.secondaryButton} onClick={onClose}>
              {t.roleManager.cancel}
            </button>
            <button type="submit" form="role-form" className={ui.primaryButton} disabled={busy !== null}>
              {busy === "save"
                ? role
                  ? t.roleManager.saving
                  : t.roleManager.creating
                : role
                  ? t.roleManager.save
                  : t.roleManager.create}
            </button>
          </>
        ) : undefined
      }
    >
      <form id="role-form" className={ui.form} onSubmit={handleSubmit} noValidate>
        {notice && <div className={ui.notice}>{notice}</div>}
        {formError && (
          <div className={ui.alertError} role="alert">
            {formError}
          </div>
        )}

        <div className={ui.fieldRow}>
          <div className={ui.field}>
            <label htmlFor="role-nameEs">{t.roleManager.nameEs}</label>
            <input
              id="role-nameEs"
              value={values.nameEs}
              maxLength={ROLE_NAME_MAX_LENGTH}
              readOnly={!isManageable}
              aria-invalid={errors.nameEs ? true : undefined}
              onChange={(event) => update("nameEs", event.target.value)}
            />
            {errors.nameEs && <span className={ui.fieldError}>{errors.nameEs}</span>}
          </div>
          <div className={ui.field}>
            <label htmlFor="role-nameEn">{t.roleManager.nameEn}</label>
            <input
              id="role-nameEn"
              value={values.nameEn}
              maxLength={ROLE_NAME_MAX_LENGTH}
              readOnly={!isManageable}
              aria-invalid={errors.nameEn ? true : undefined}
              onChange={(event) => update("nameEn", event.target.value)}
            />
            {errors.nameEn && <span className={ui.fieldError}>{errors.nameEn}</span>}
          </div>
        </div>
        <span className={ui.hint}>{t.roleManager.namesHint}</span>

        <div className={ui.field}>
          <label htmlFor="role-tier">{t.roleManager.tier}</label>
          <select
            id="role-tier"
            value={values.tier}
            disabled={tierLocked}
            aria-invalid={errors.tier ? true : undefined}
            onChange={(event) => update("tier", event.target.value as RoleTier)}
          >
            {ROLE_TIERS.map((tier) => (
              <option key={tier} value={tier} disabled={tier === "SuperAdmin" && actor.roleTier !== "SuperAdmin"}>
                {t.roleTiers[tier]}
              </option>
            ))}
          </select>
          <span className={ui.hint}>
            {t.roleTierHints[values.tier]}
            {isManageable && !accessLocked && role && role.userCount > 0 && ` ${t.roleManager.tierLocked}`}
          </span>
          {errors.tier && <span className={ui.fieldError}>{errors.tier}</span>}
        </div>

        {values.tier === "Admin" && (
          <label className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={values.hasDeveloperProfile}
              disabled={!isManageable || busy !== null}
              onChange={(event) => setValues((current) => ({ ...current, hasDeveloperProfile: event.target.checked }))}
            />
            <span>
              <strong>{t.deletion.developerProfile}</strong>
              <span className={ui.hint}>{t.deletion.developerProfileHint}</span>
            </span>
          </label>
        )}

        <section className={styles.section}>
          <h3>{t.roleManager.permissionsSection}</h3>
          <p className={ui.hint}>{t.roleManager.permissionsHint}</p>
          {errors.permissions && <span className={ui.fieldError}>{errors.permissions}</span>}
          <div className={styles.permissions}>
            {MODULES.map((moduleCode) => {
              const level = values.permissions[moduleCode];
              return (
                <div key={moduleCode} className={styles.permissionRow}>
                  <span className={styles.permissionName}>{t.modules[moduleCode]}</span>
                  <span className={`${styles.levelBadge} ${styles[`level${level}`]}`}>{t.access[level]}</span>
                  <select
                    aria-label={t.modules[moduleCode]}
                    value={String(level)}
                    disabled={accessLocked || busy !== null}
                    onChange={(event) => updateLevel(moduleCode, Number(event.target.value) as AccessLevel)}
                  >
                    {ACCESS_LEVELS.map((option) => (
                      <option key={option} value={option} disabled={option > actor.permissions[moduleCode]}>
                        {t.access[option]}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </section>

        {canDeleteRecords && role && isManageable && !canDelete && !role.isSystem && (
          <span className={ui.hint}>{t.roleManager.deleteHint}</span>
        )}
      </form>
    </Modal>
  );
}
