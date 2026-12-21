import { getAttachmentKind, type AttachmentKind } from "@/lib/task-attachments";
import styles from "./TaskAttachments.module.scss";

const LABELS: Record<AttachmentKind, string> = {
  image: "IMG",
  pdf: "PDF",
  document: "DOC",
  spreadsheet: "XLS",
  presentation: "PPT",
  archive: "ZIP",
  text: "TXT",
};

export function FileBadge({ contentType }: { contentType: string }) {
  const kind = getAttachmentKind(contentType);
  return (
    <span className={`${styles.badge} ${styles[`badge_${kind}`]}`} aria-hidden="true">
      {contentType === "text/csv" ? "CSV" : LABELS[kind]}
    </span>
  );
}
