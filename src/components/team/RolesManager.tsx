"use client";

import { useCallback, useMemo, useState } from "react";
import { DataTable, type TableColumn } from "@/components/data-table/DataTable";
import { PlusIcon, SearchIcon } from "@/components/icons";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { canManageTeam, MODULES } from "@/lib/permissions";
import { getRoleName, type Role } from "@/lib/roles";
import { RoleFormModal, type RoleActor } from "./RoleFormModal";
import { TeamTabs } from "./TeamTabs";
import styles from "./Team.module.scss";

type Row = Role & { name: string; rowId: number };
type Dialog = { kind: "create" } | { kind: "edit"; roleCode: string };

interface RolesManagerProps {
  roles: Role[];
  actor: RoleActor;
}

export function RolesManager({ roles, actor }: RolesManagerProps) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState("");
  const closeDialog = useCallback(() => setDialog(null), []);
  const canEdit = canManageTeam(actor.permissions);

  const rows: Row[] = useMemo(() => roles.map((role, index) => ({ ...role, name: getRoleName(role, locale), rowId: index })), [roles, locale]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => `${row.nameEs} ${row.nameEn}`.toLowerCase().includes(query));
  }, [rows, search]);

  const columns: TableColumn<Row>[] = [
    {
      key: "name",
      label: t.roleManager.role,
      sortable: true,
      render: (row) => (
        <span className={styles.memberText}>
          <strong>{row.name}</strong>
          {row.isSystem && <small>{t.roleManager.system}</small>}
        </span>
      ),
    },
    {
      key: "tier",
      label: t.roleManager.tier,
      sortable: true,
      render: (row) => <span className={`${styles.roleBadge} ${styles[`tier${row.tier}`]}`}>{t.roleTiers[row.tier]}</span>,
    },
    { key: "userCount", label: t.roleManager.users, sortable: true, render: (row) => t.roleManager.userCount(row.userCount) },
    {
      key: "permissions",
      label: t.roleManager.access,
      render: (row) => {
        const granted = MODULES.filter((moduleCode) => row.permissions[moduleCode] > 0);
        if (granted.length === 0) return <span className={ui.hint}>{t.roleManager.noAccess}</span>;
        return (
          <span className={styles.accessChips}>
            {granted.map((moduleCode) => (
              <span
                key={moduleCode}
                className={`${styles.levelBadge} ${styles[`level${row.permissions[moduleCode]}`]}`}
                title={t.access[row.permissions[moduleCode]]}
              >
                {t.modules[moduleCode]}
              </span>
            ))}
          </span>
        );
      },
    },
    {
      key: "roleCode",
      label: t.roleManager.actions,
      render: () => <span className={ui.linkButton}>{canEdit ? t.roleManager.edit : t.roleManager.view}</span>,
    },
  ];

  const editing = dialog?.kind === "edit" ? roles.find((role) => role.roleCode === dialog.roleCode) : undefined;

  return (
    <section className={ui.page}>
      <div className={ui.header}>
        <div>
          <h1 className={ui.title}>{t.team.title}</h1>
          <p className={ui.subtitle}>{t.roleManager.subtitle}</p>
        </div>
        {canEdit && (
          <button
            type="button"
            className={ui.primaryButton}
            onClick={() => {
              setMessage("");
              setDialog({ kind: "create" });
            }}
          >
            <PlusIcon size={16} />
            {t.roleManager.newRole}
          </button>
        )}
      </div>

      <TeamTabs />

      {!canEdit && <div className={ui.notice}>{t.roleManager.readOnly}</div>}
      {message && (
        <div className={ui.alertSuccess} role="status">
          {message}
        </div>
      )}

      <div className={ui.filters}>
        <div className={ui.searchBox}>
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder={t.roleManager.searchPlaceholder}
            aria-label={t.roleManager.searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        getRowKey={(row) => row.rowId}
        pageSize={10}
        emptyMessage={t.roleManager.empty}
        onRowClick={(row) => {
          setMessage("");
          setDialog({ kind: "edit", roleCode: row.roleCode });
        }}
      />

      {(dialog?.kind === "create" || editing) && (
        <RoleFormModal
          key={editing?.roleCode ?? "new"}
          role={editing ?? null}
          actor={actor}
          canEdit={canEdit}
          onClose={closeDialog}
          onSaved={(text) => {
            setDialog(null);
            setMessage(text);
          }}
        />
      )}
    </section>
  );
}
