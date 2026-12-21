import { DashboardTables } from "@/components/dashboard-tables/DashboardTables";
import { MemberDashboard } from "@/components/member-dashboard/MemberDashboard";
import { AlertIcon, CheckIcon, ClockIcon, TeamIcon } from "@/components/icons";
import { getDictionary } from "@/i18n/server";
import { getDeveloperDelayRisk, getDeveloperWorkload } from "@/lib/server/dashboard";
import { getProjectMembers, getProjects } from "@/lib/server/projects";
import { getScope } from "@/lib/server/scope";
import { requireAccess } from "@/lib/server/session";
import { getBoardTasks } from "@/lib/server/task-board";
import styles from "./page.module.scss";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireAccess("Dashboard");
  const scope = await getScope(user);
  if (scope) {
    const [tasks, projects] = await Promise.all([getBoardTasks(user), getProjects(scope)]);
    const memberProjects = await Promise.all(
      projects.map(async (project) => ({
        ...project,
        teammates: (await getProjectMembers(project.projectId))
          .filter((member) => member.developerId !== scope.developerId && member.isActive)
          .map((member) => member.fullName),
      })),
    );
    return <MemberDashboard firstName={user.fullName.split(" ")[0]} tasks={tasks} projects={memberProjects} />;
  }

  const [t, workload, projects, delayRisk] = await Promise.all([
    getDictionary(),
    getDeveloperWorkload(),
    getProjects(),
    getDeveloperDelayRisk(),
  ]);

  const stats = [
    {
      label: t.dashboard.totalTasks,
      value: projects.reduce((sum, project) => sum + project.totalTasks, 0),
      icon: <CheckIcon size={22} />,
      color: styles.statIconBlue,
    },
    {
      label: t.dashboard.openTasks,
      value: projects.reduce((sum, project) => sum + project.openTasks, 0),
      icon: <ClockIcon size={22} />,
      color: styles.statIconYellow,
    },
    {
      label: t.dashboard.highRiskDevelopers,
      value: delayRisk.filter((developer) => developer.highRiskFlag === 1).length,
      icon: <AlertIcon size={22} />,
      color: styles.statIconRed,
    },
    { label: t.dashboard.teamMembers, value: workload.length, icon: <TeamIcon size={22} />, color: styles.statIconTeal },
  ];

  return (
    <section className={styles.dashboard}>
      <div className={styles.dashboardHeader}>
        <div>
          <h1 className={styles.dashboardTitle}>{t.dashboard.title}</h1>
          <p className={styles.dashboardSubtitle}>{t.dashboard.subtitle}</p>
        </div>
      </div>

      <div className={styles.statsGrid}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.statCard}>
            <div className={`${styles.statIcon} ${stat.color}`}>{stat.icon}</div>
            <div className={styles.statInfo}>
              <span className={styles.statValue}>{stat.value}</span>
              <span className={styles.statLabel}>{stat.label}</span>
            </div>
          </div>
        ))}
      </div>

      <DashboardTables workload={workload} projects={projects} delayRisk={delayRisk} />
    </section>
  );
}
