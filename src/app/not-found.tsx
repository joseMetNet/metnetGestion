import { getDictionary } from "@/i18n/server";
import styles from "./status.module.scss";

export default async function NotFound() {
  const t = await getDictionary();

  return (
    <div className={styles.status}>
      <h1>{t.status.notFoundTitle}</h1>
      <p>{t.status.notFoundText}</p>
    </div>
  );
}
