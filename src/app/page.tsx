import { redirect } from "next/navigation";
import { getDictionary } from "@/i18n/server";
import { getHomePath } from "@/lib/permissions";
import { requireUser } from "@/lib/server/session";
import styles from "./status.module.scss";

export default async function HomePage() {
  const user = await requireUser();
  const homePath = getHomePath(user.permissions);
  if (homePath) redirect(homePath);

  const t = await getDictionary();
  return (
    <div className={styles.status}>
      <h1>{t.status.noAccessTitle}</h1>
      <p>{t.status.noAccessText}</p>
    </div>
  );
}
