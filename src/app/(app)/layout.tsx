import type { ReactNode } from "react";
import { DeleteAccessProvider } from "@/components/delete-button/DeleteButton";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { Topbar } from "@/components/topbar/Topbar";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { canDeleteRecords } from "@/lib/roles";
import { requireUser } from "@/lib/server/session";
import { getRole } from "@/lib/server/roles";
import { getSettings } from "@/lib/server/settings";
import { getLogoUrl } from "@/lib/settings";
import styles from "./layout.module.scss";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, settings] = await Promise.all([requireUser(), getSettings()]);
  const role = await getRole(user.roleCode);

  return (
    <DeleteAccessProvider canDelete={canDeleteRecords(user)}>
      <div className={styles.appLayout}>
        <Sidebar
          userName={user.fullName}
          userEmail={user.email}
          role={role ? { roleCode: role.roleCode, nameEn: role.nameEn, nameEs: role.nameEs, tier: role.tier } : null}
          permissions={user.permissions}
          appName={settings.appName}
          logoUrl={getLogoUrl(settings)}
        />
        <div className={styles.appMain}>
          <Topbar canCreateTasks={canAccess(user.permissions, "Projects", ACCESS_EDIT)} appName={settings.appName} />
          <main className={styles.appContent}>{children}</main>
        </div>
      </div>
    </DeleteAccessProvider>
  );
}
