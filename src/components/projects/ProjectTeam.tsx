"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { TeamIcon } from "@/components/icons";
import { sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import type { Developer, ProjectMember } from "@/types";
import styles from "./Projects.module.scss";

type Dialog = { kind: "change" | "remove"; member: ProjectMember };

interface ProjectTeamProps {
  projectId: number;
  members: ProjectMember[];
  developers: Developer[];
  canManage: boolean;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function ProjectTeam({ projectId, members, developers, canManage }: ProjectTeamProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [newMemberId, setNewMemberId] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const memberIds = useMemo(() => new Set(members.map((member) => member.developerId)), [members]);
  const candidates = useMemo(
    () => developers.filter((developer) => !memberIds.has(developer.developerId)),
    [developers, memberIds],
  );

  const closeDialog = useCallback(() => {
    setDialog(null);
    setReplacementId("");
  }, []);

  async function submit(request: () => ReturnType<typeof sendJson>, success?: (data: unknown) => string) {
    setBusy(true);
    setMessage(null);
    const response = await request();
    setBusy(false);
    if (!response.ok) {
      setMessage({ kind: "error", text: response.error ?? t.common.genericError });
      return false;
    }
    setMessage(success ? { kind: "success", text: success(response.data) } : null);
    router.refresh();
    return true;
  }

  async function addMember() {
    if (!newMemberId) return;
    const added = await submit(() =>
      sendJson(`/api/projects/${projectId}/members`, "POST", { developerId: Number(newMemberId) }),
    );
    if (added) setNewMemberId("");
  }

  async function changeMember(member: ProjectMember) {
    if (!replacementId) return;
    const changed = await submit(
      () =>
        sendJson(`/api/projects/${projectId}/members/${member.developerId}`, "PUT", {
          developerId: Number(replacementId),
        }),
      (data) => t.projects.movedTasks((data as { movedTasks: number }).movedTasks),
    );
    if (changed) closeDialog();
  }

  async function removeMember(member: ProjectMember) {
    const removed = await submit(() => sendJson(`/api/projects/${projectId}/members/${member.developerId}`, "DELETE"));
    if (removed) closeDialog();
  }

  return (
    <section className={styles.teamPanel}>
      <div className={styles.teamHeader}>
        <h2>
          <TeamIcon size={18} />
          {t.projects.teamTitle}
        </h2>
        <span className={ui.hint}>{t.projects.membersCount(members.length)}</span>
      </div>

      {message && !dialog && (
        <div className={message.kind === "error" ? ui.alertError : ui.alertSuccess} role="status">
          {message.text}
        </div>
      )}

      {members.length === 0 ? (
        <p className={ui.hint}>{t.projects.teamEmpty}</p>
      ) : (
        <ul className={styles.memberList}>
          {members.map((member) => (
            <li key={member.developerId} className={styles.memberRow}>
              <span className={styles.memberAvatar}>{getInitials(member.fullName)}</span>
              <div className={styles.memberInfo}>
                <span className={styles.memberName}>
                  {member.fullName}
                  {!member.isActive && <span className={styles.inactiveTag}>{t.projects.inactive}</span>}
                </span>
                <span className={styles.memberMeta}>
                  {t.projects.openTasks(member.openTasks)} ·{" "}
                  {member.otherProjects.length > 0
                    ? t.projects.alsoIn(member.otherProjects.join(", "))
                    : t.projects.onlyHere}
                </span>
              </div>
              {canManage && (
                <div className={styles.memberActions}>
                  <button type="button" className={ui.secondaryButton} onClick={() => setDialog({ kind: "change", member })}>
                    {t.projects.change}
                  </button>
                  <button type="button" className={ui.linkButton} onClick={() => setDialog({ kind: "remove", member })}>
                    {t.projects.remove}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <div className={styles.addRow}>
          <select
            aria-label={t.projects.addMember}
            value={newMemberId}
            disabled={busy || candidates.length === 0}
            onChange={(event) => setNewMemberId(event.target.value)}
          >
            <option value="">{t.projects.selectDeveloper}</option>
            {candidates.map((developer) => (
              <option key={developer.developerId} value={developer.developerId}>
                {developer.fullName}
              </option>
            ))}
          </select>
          <button type="button" className={ui.primaryButton} disabled={!newMemberId || busy} onClick={addMember}>
            {busy && !dialog ? t.projects.adding : t.projects.addMember}
          </button>
        </div>
      )}

      {dialog?.kind === "change" && (
        <Modal
          title={t.projects.changeTitle(dialog.member.fullName)}
          onClose={closeDialog}
          footer={
            <>
              <button type="button" className={ui.secondaryButton} onClick={closeDialog}>
                {t.projects.cancel}
              </button>
              <button
                type="button"
                className={ui.primaryButton}
                disabled={!replacementId || busy}
                onClick={() => changeMember(dialog.member)}
              >
                {t.projects.confirmChange}
              </button>
            </>
          }
        >
          {message?.kind === "error" && <div className={ui.alertError}>{message.text}</div>}
          <p className={ui.hint}>{t.projects.changeHint(dialog.member.openTasks)}</p>
          <div className={ui.field}>
            <label htmlFor="replacement">{t.projects.replaceWith}</label>
            <select id="replacement" value={replacementId} onChange={(event) => setReplacementId(event.target.value)}>
              <option value="">{t.projects.selectDeveloper}</option>
              {developers
                .filter((developer) => developer.developerId !== dialog.member.developerId)
                .map((developer) => (
                  <option key={developer.developerId} value={developer.developerId}>
                    {developer.fullName}
                  </option>
                ))}
            </select>
          </div>
        </Modal>
      )}

      {dialog?.kind === "remove" && (
        <Modal
          title={t.projects.removeTitle(dialog.member.fullName)}
          onClose={closeDialog}
          footer={
            <>
              <button type="button" className={ui.secondaryButton} onClick={closeDialog}>
                {t.projects.cancel}
              </button>
              <button
                type="button"
                className={ui.dangerButton}
                disabled={busy || dialog.member.openTasks > 0}
                onClick={() => removeMember(dialog.member)}
              >
                {t.projects.confirmRemove}
              </button>
            </>
          }
        >
          {message?.kind === "error" && <div className={ui.alertError}>{message.text}</div>}
          {dialog.member.openTasks > 0 ? (
            <div className={ui.notice}>{t.projects.removeBlocked(dialog.member.openTasks)}</div>
          ) : (
            <p className={ui.hint}>{t.projects.removeText}</p>
          )}
        </Modal>
      )}
    </section>
  );
}
