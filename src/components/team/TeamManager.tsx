"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { ChevronDownIcon, FilterIcon, PlusIcon, SearchIcon } from "@/components/icons";
import type { Dictionary } from "@/i18n/dictionaries";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import {
  canManageTeam,
  emptyPermissions,
  getAssignableRoles,
  isWithin,
  resolvePermissions,
  type Permissions,
} from "@/lib/permissions";
import { getRoleName, type Role } from "@/lib/roles";
import type { TeamMember } from "@/types";
import { CreateUserModal } from "./CreateUserModal";
import { ManageUserModal } from "./ManageUserModal";
import { PasswordModal } from "./PasswordModal";
import { RoleBadge } from "./RoleBadge";
import { TeamTabs } from "./TeamTabs";
import ui from "@/components/ui/ui.module.scss";
import styles from "./Team.module.scss";

const NO_ACCOUNT = "none";

type Row = TeamMember & { rowId: number };
type Dialog =
  | { kind: "create"; developer: TeamMember | null }
  | { kind: "manage"; userId: number }
  | { kind: "password"; name: string; password: string };

interface TeamManagerProps {
  members: TeamMember[];
  roles: Role[];
  actor: { userId: number; permissions: Permissions };
  timeZone: string;
}

function getInitials(member: TeamMember) {
  return `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
}

export function TeamManager({ members, roles, actor, timeZone }: TeamManagerProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const closeDialog = useCallback(() => setDialog(null), []);

  const canEdit = canManageTeam(actor.permissions);
  const assignableRoles = useMemo(
    () => (canEdit ? getAssignableRoles(actor.permissions, roles) : []),
    [canEdit, actor.permissions, roles],
  );
  const rolesByCode = useMemo(() => new Map(roles.map((item) => [item.roleCode, item])), [roles]);

  const getManageState = useCallback(
    (member: TeamMember): { canManage: boolean; notice: string | null } => {
      if (!canEdit) return { canManage: false, notice: t.team.readOnly };
      if (member.userId === actor.userId) return { canManage: false, notice: t.team.selfNotice };
      if (!member.roleCode) return { canManage: false, notice: null };
      const permissions = resolvePermissions(rolesByCode.get(member.roleCode)?.permissions ?? emptyPermissions(), member.overrides);
      return isWithin(permissions, actor.permissions)
        ? { canManage: true, notice: null }
        : { canManage: false, notice: t.team.notManageableNotice };
    },
    [canEdit, actor, rolesByCode, t],
  );

  const rows: Row[] = useMemo(
    () => members.map((member) => ({ ...member, rowId: member.userId ?? -(member.developerId ?? 0) })),
    [members],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((member) => {
      const text = `${member.firstName} ${member.lastName} ${member.email}`.toLowerCase();
      const matchesRole = !role || (role === NO_ACCOUNT ? !member.userId : member.roleCode === role);
      return text.includes(query) && matchesRole;
    });
  }, [rows, search, role]);

  const columns = useMemo(
    () => getColumns(t, actor.userId, timeZone, canEdit, rolesByCode, (developer) => setDialog({ kind: "create", developer })),
    [t, actor.userId, timeZone, canEdit, rolesByCode],
  );

  const stats = [
    { label: t.team.totalUsers, value: members.filter((member) => member.userId).length },
    { label: t.team.activeUsers, value: members.filter((member) => member.userId && member.isActive).length },
    { label: t.team.withoutAccount, value: members.filter((member) => !member.userId).length },
  ];

  const managed = dialog?.kind === "manage" ? members.find((member) => member.userId === dialog.userId) : undefined;
  const managedState = managed ? getManageState(managed) : null;

  function handleCreated(name: string, password: string) {
    setDialog({ kind: "password", name, password });
    router.refresh();
  }

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.team.title}</h1>
          <p className={ui.subtitle}>{t.team.subtitle}</p>
        </div>
        {canEdit && (
          <button type="button" className={ui.primaryButton} onClick={() => setDialog({ kind: "create", developer: null })}>
            <PlusIcon size={16} />
            {t.team.addUser}
          </button>
        )}
      </div>

      <TeamTabs />

      {!canEdit && <div className={ui.notice}>{t.team.readOnly}</div>}

      <div className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <span className={styles.statValue}>{stat.value}</span>
            <span className={styles.statLabel}>{stat.label}</span>
          </div>
        ))}
      </div>

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.team.searchPlaceholder}
            aria-label={t.team.searchLabel}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className={ui.filterGroup}>
          <FilterIcon size={14} />
          <select aria-label={t.team.filterByRole} value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">{t.team.allRoles}</option>
            {roles.map((item) => (
              <option key={item.roleCode} value={item.roleCode}>
                {getRoleName(item, locale)}
              </option>
            ))}
            <option value={NO_ACCOUNT}>{t.team.noAccountRole}</option>
          </select>
          <ChevronDownIcon size={14} className={ui.chevron} />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredRows}
        getRowKey={(row) => row.rowId}
        pageSize={10}
        onRowClick={(row) => {
          if (row.userId) setDialog({ kind: "manage", userId: row.userId });
          else if (canEdit) setDialog({ kind: "create", developer: row });
        }}
      />

      {dialog?.kind === "create" && (
        <CreateUserModal
          developer={dialog.developer}
          assignableRoles={assignableRoles}
          onClose={closeDialog}
          onCreated={handleCreated}
        />
      )}
      {managed?.userId && managed.roleCode && managedState && (
        <ManageUserModal
          key={managed.userId}
          member={{ ...managed, userId: managed.userId, roleCode: managed.roleCode }}
          actorPermissions={actor.permissions}
          roles={roles}
          assignableRoles={assignableRoles}
          canManage={managedState.canManage}
          notice={managedState.notice === t.team.readOnly ? null : managedState.notice}
          onClose={closeDialog}
          onPasswordReset={(name, password) => setDialog({ kind: "password", name, password })}
        />
      )}
      {dialog?.kind === "password" && <PasswordModal name={dialog.name} password={dialog.password} onClose={closeDialog} />}
    </section>
  );
}

function getColumns(
  t: Dictionary,
  actorId: number,
  timeZone: string,
  canEdit: boolean,
  rolesByCode: Map<string, Role>,
  onGiveAccess: (developer: TeamMember) => void,
): TableColumn<Row>[] {
  return [
    {
      key: "firstName",
      label: t.team.member,
      sortable: true,
      render: (member) => (
        <div className={styles.member}>
          <span className={styles.avatar}>{getInitials(member)}</span>
          <span className={styles.memberText}>
            <strong>
              {member.firstName} {member.lastName}
              {member.userId === actorId && <span className={styles.youBadge}>{t.team.you}</span>}
            </strong>
            <small>{member.email}</small>
          </span>
        </div>
      ),
    },
    {
      key: "roleCode",
      label: t.team.role,
      sortable: true,
      render: (member) => {
        const role = member.roleCode ? rolesByCode.get(member.roleCode) : undefined;
        return role ? (
          <RoleBadge role={role} />
        ) : (
          <span className={styles.roleBadge}>{t.team.noAccount}</span>
        );
      },
    },
    {
      key: "isActive",
      label: t.team.status,
      sortable: true,
      render: (member) => (
        <span className={`${styles.statusBadge} ${member.isActive ? styles.statusActive : styles.statusInactive}`}>
          {member.isActive ? t.team.active : t.team.inactive}
        </span>
      ),
    },
    {
      key: "lastLoginAt",
      label: t.team.lastLogin,
      sortable: true,
      render: (member) =>
        member.userId ? (member.lastLoginAt ? formatDate(member.lastLoginAt, t.dateLocale, timeZone) : t.team.never) : "—",
    },
    {
      key: "rowId",
      label: t.team.actions,
      render: (member) =>
        member.userId ? (
          <span className={ui.linkButton}>{canEdit && member.userId !== actorId ? t.team.manage : t.team.view}</span>
        ) : canEdit ? (
          <button
            type="button"
            className={ui.linkButton}
            onClick={(event) => {
              event.stopPropagation();
              onGiveAccess(member);
            }}
          >
            {t.team.giveAccess}
          </button>
        ) : (
          "—"
        ),
    },
  ];
}
