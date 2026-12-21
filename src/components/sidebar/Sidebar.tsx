"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  AddCircleIcon,
  BoardIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DashboardIcon,
  LogoutIcon,
  IdCardIcon,
  MegaphoneIcon,
  MenuIcon,
  SettingsIcon,
  ProjectIcon,
  TeamIcon,
  WalletIcon,
} from "@/components/icons";
import { BrandMark } from "@/components/brand/BrandMark";
import { useI18n } from "@/i18n/I18nProvider";
import { ACCESS_EDIT, canAccess, type Permissions } from "@/lib/permissions";
import { getRoleLabel, getRoleName, type RoleIdentity } from "@/lib/roles";
import styles from "./Sidebar.module.scss";

interface SidebarProps {
  userName: string;
  userEmail: string;
  role: RoleIdentity | null;
  permissions: Permissions;
  appName: string;
  logoUrl: string | null;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function Sidebar({ userName, userEmail, role, permissions, appName, logoUrl }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useI18n();
  const navItems = [
    { label: t.nav.dashboard, href: "/dashboard", Icon: DashboardIcon, visible: canAccess(permissions, "Dashboard") },
    { label: t.nav.projectTasks, href: "/projects", Icon: ProjectIcon, visible: canAccess(permissions, "Projects") },
    {
      label: role?.tier === "Member" ? t.nav.myTasks : t.nav.tasks,
      href: "/tasks",
      Icon: BoardIcon,
      visible: canAccess(permissions, "Projects"),
    },
    {
      label: t.nav.newTask,
      href: "/new-task",
      Icon: AddCircleIcon,
      visible: canAccess(permissions, "Projects", ACCESS_EDIT),
    },
    { label: t.nav.marketing, href: "/marketing", Icon: MegaphoneIcon, visible: canAccess(permissions, "Marketing") },
    { label: t.nav.finance, href: "/finance", Icon: WalletIcon, visible: canAccess(permissions, "Finance") },
    {
      label: t.nav.humanResources,
      href: "/human-resources",
      Icon: IdCardIcon,
      visible: canAccess(permissions, "HumanResources"),
    },
    { label: t.nav.team, href: "/team", Icon: TeamIcon, visible: canAccess(permissions, "Team") },
    { label: t.nav.settings, href: "/settings", Icon: SettingsIcon, visible: canAccess(permissions, "Settings") },
  ].filter((item) => item.visible);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!response?.ok) return;
    router.replace("/login");
    router.refresh();
  }

  const className = [styles.sidebar, isCollapsed && styles.collapsed, isMobileOpen && styles.open]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <button
        type="button"
        className={styles.mobileToggle}
        aria-label={isMobileOpen ? t.nav.closeMenu : t.nav.openMenu}
        onClick={() => setIsMobileOpen(!isMobileOpen)}
      >
        {isMobileOpen ? <CloseIcon /> : <MenuIcon />}
      </button>

      <div
        className={`${styles.sidebarOverlay} ${isMobileOpen ? styles.visible : ""}`}
        onClick={() => setIsMobileOpen(false)}
      />

      <aside className={className}>
        <div className={styles.sidebarBrand}>
          <BrandMark appName={appName} logoUrl={logoUrl} />
          {!isCollapsed && <span className={styles.brandName}>{appName}</span>}
          <button
            type="button"
            className={styles.collapseBtn}
            aria-label={isCollapsed ? t.nav.expand : t.nav.collapse}
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            {isCollapsed ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
          </button>
        </div>

        <nav className={styles.sidebarNav}>
          {navItems.map(({ label, href, Icon }) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                title={label}
                onClick={() => setIsMobileOpen(false)}
              >
                <span className={styles.navIcon}>
                  <Icon />
                </span>
                {!isCollapsed && <span className={styles.navLabel}>{label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarUser}>
          <div className={styles.userAvatar} title={`${userName}\n${userEmail}`}>
            {getInitials(userName)}
          </div>
          {!isCollapsed && (
            <div className={styles.userInfo} title={userEmail}>
              <span className={styles.userName}>{userName}</span>
              {role ? (
                <span className={`${styles.userRole} ${styles[`tier${role.tier}`]}`} title={getRoleName(role, locale)}>
                  {getRoleLabel(role, locale, t.roleTiers)}
                </span>
              ) : (
                <span className={styles.userEmail}>{userEmail}</span>
              )}
            </div>
          )}
          <button type="button" className={styles.signOut} aria-label={t.nav.signOut} title={t.nav.signOut} onClick={signOut}>
            <LogoutIcon size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
