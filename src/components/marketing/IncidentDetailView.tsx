"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useCanDelete } from "@/components/delete-button/DeleteButton";
import { ChevronLeftIcon, ImageIcon, TrashIcon } from "@/components/icons";
import { sendForm, sendJson } from "@/components/ui/api";
import { Modal } from "@/components/ui/Modal";
import ui from "@/components/ui/ui.module.scss";
import { useI18n } from "@/i18n/I18nProvider";
import { formatDate } from "@/lib/dates";
import { INCIDENT_MAX_IMAGES } from "@/lib/incident-validation";
import { INCIDENT_STATUSES, type IncidentDetail, type IncidentStatus } from "@/types";
import { IncidentPriorityBadge, IncidentStatusBadge } from "./IncidentBadges";
import { IncidentFormModal, type ProjectOption } from "./IncidentFormModal";
import { ImagePicker } from "./ImagePicker";
import { Lightbox } from "./Lightbox";
import styles from "./Marketing.module.scss";

interface IncidentDetailViewProps {
  incident: IncidentDetail;
  projects: ProjectOption[];
  canEdit: boolean;
  timeZone: string;
}

type Status = { kind: "success" | "error"; message: string } | null;

export function IncidentDetailView({ incident, projects, canEdit, timeZone }: IncidentDetailViewProps) {
  const { t } = useI18n();
  const router = useRouter();
  const canDelete = useCanDelete();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<Status>(null);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [imageMessage, setImageMessage] = useState<Status>(null);
  const [removingImage, setRemovingImage] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const closeEdit = useCallback(() => setIsEditing(false), []);
  const closeDelete = useCallback(() => setIsDeleting(false), []);
  const closeViewer = useCallback(() => setViewerIndex(null), []);

  const baseUrl = `/api/marketing/incidents/${incident.incidentId}`;
  const gallery = incident.images.map((image) => ({ ...image, url: `${baseUrl}/images/${image.imageId}`, name: image.fileName }));
  const remainingSlots = INCIDENT_MAX_IMAGES - incident.images.length;
  const date = (value: string | null) => formatDate(value, t.dateLocale, timeZone);

  async function changeStatus(status: IncidentStatus) {
    if (status === incident.status || statusBusy) return;
    setStatusBusy(true);
    setStatusMessage(null);
    const response = await sendJson(`${baseUrl}/status`, "PUT", { status });
    setStatusBusy(false);
    if (!response.ok) {
      setStatusMessage({ kind: "error", message: response.error ?? t.common.genericError });
      return;
    }
    setStatusMessage({ kind: "success", message: t.marketing.statusChanged });
    router.refresh();
  }

  async function uploadImages() {
    if (newFiles.length === 0 || uploadBusy) return;
    const body = new FormData();
    newFiles.forEach((file) => body.append("images", file, file.name));
    setUploadBusy(true);
    setImageMessage(null);
    const response = await sendForm(`${baseUrl}/images`, "POST", body);
    setUploadBusy(false);
    if (!response.ok) {
      setImageMessage({ kind: "error", message: response.error ?? t.common.genericError });
      return;
    }
    setNewFiles([]);
    router.refresh();
  }

  async function removeImage(imageId: number) {
    setRemovingImage(imageId);
    setImageMessage(null);
    const response = await sendJson(`${baseUrl}/images/${imageId}`, "DELETE");
    setRemovingImage(null);
    if (!response.ok) {
      setImageMessage({ kind: "error", message: response.error ?? t.common.genericError });
      return;
    }
    router.refresh();
  }

  async function deleteIncident() {
    setDeleteBusy(true);
    setDeleteError("");
    const response = await sendJson(baseUrl, "DELETE");
    setDeleteBusy(false);
    if (!response.ok) {
      setDeleteError(response.error ?? t.common.genericError);
      return;
    }
    router.push("/marketing");
    router.refresh();
  }

  return (
    <section className={ui.page}>
      <div className={styles.detailTop}>
        <Link href="/marketing" className={styles.backLink}>
          <ChevronLeftIcon size={14} />
          {t.marketing.allIncidents}
        </Link>
        {(canEdit || canDelete) && (
          <div className={styles.headerActions}>
            {canEdit && (
              <button type="button" className={ui.secondaryButton} onClick={() => setIsEditing(true)}>
                {t.marketing.edit}
              </button>
            )}
            {canDelete && (
              <button type="button" className={ui.dangerButton} onClick={() => setIsDeleting(true)}>
                <TrashIcon size={15} />
                {t.marketing.delete}
              </button>
            )}
          </div>
        )}
      </div>

      {!canEdit && <div className={ui.notice}>{t.marketing.readOnly}</div>}

      <div className={styles.detailLayout}>
        <div className={styles.detailMain}>
          <article className={styles.panel}>
            <div className={styles.cardTop}>
              <IncidentStatusBadge status={incident.status} />
              <IncidentPriorityBadge priority={incident.priority} />
            </div>
            <h1 className={styles.detailTitle}>{incident.title}</h1>
            <p className={styles.description}>{incident.description}</p>
          </article>

          <section className={styles.panel} aria-labelledby="incident-gallery">
            <div className={styles.panelHeader}>
              <h2 id="incident-gallery" className={styles.panelTitle}>
                {t.marketing.gallery}
              </h2>
              <span className={styles.panelCount}>{t.marketing.imagesCount(incident.images.length)}</span>
            </div>
            {gallery.length === 0 ? (
              <div className={styles.galleryEmpty}>
                <ImageIcon size={24} />
                {t.marketing.galleryEmpty}
              </div>
            ) : (
              <ul className={styles.gallery}>
                {gallery.map((image, index) => (
                  <li key={image.imageId} className={styles.galleryItem}>
                    <button
                      type="button"
                      className={styles.galleryOpen}
                      aria-label={t.marketing.openImage(image.fileName)}
                      onClick={() => setViewerIndex(index)}
                    >
                      <Image src={image.url} alt={image.fileName} fill sizes="(max-width: 700px) 50vw, 220px" unoptimized />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className={styles.galleryDelete}
                        aria-label={t.marketing.deleteImage(image.fileName)}
                        title={t.marketing.deleteImage(image.fileName)}
                        disabled={removingImage !== null}
                        onClick={() => removeImage(image.imageId)}
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                    <span className={styles.galleryName} title={image.fileName}>
                      {image.fileName}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {canEdit && remainingSlots > 0 && (
              <div className={styles.uploadArea}>
                <ImagePicker
                  files={newFiles}
                  maxFiles={remainingSlots}
                  disabled={uploadBusy}
                  onChange={setNewFiles}
                  onError={(message) => setImageMessage(message ? { kind: "error", message } : null)}
                />
                {newFiles.length > 0 && (
                  <div className={styles.uploadActions}>
                    <button type="button" className={ui.primaryButton} disabled={uploadBusy} onClick={uploadImages}>
                      {uploadBusy ? t.marketing.uploading : t.marketing.uploadImages(newFiles.length)}
                    </button>
                  </div>
                )}
              </div>
            )}
            {imageMessage && (
              <div className={imageMessage.kind === "error" ? ui.alertError : ui.alertSuccess} role="alert">
                {imageMessage.message}
              </div>
            )}
          </section>
        </div>

        <aside className={styles.detailSide}>
          {canEdit && (
            <section className={styles.panel} aria-labelledby="incident-status">
              <h2 id="incident-status" className={styles.panelTitle}>
                {t.marketing.status}
              </h2>
              <div className={styles.segmented} role="group" aria-labelledby="incident-status">
                {INCIDENT_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={status === incident.status ? styles.segmentActive : ""}
                    aria-pressed={status === incident.status}
                    disabled={statusBusy}
                    onClick={() => changeStatus(status)}
                  >
                    {t.incidentStatus[status]}
                  </button>
                ))}
              </div>
              {statusMessage && (
                <div
                  className={statusMessage.kind === "error" ? ui.alertError : ui.alertSuccess}
                  role={statusMessage.kind === "error" ? "alert" : "status"}
                >
                  {statusMessage.message}
                </div>
              )}
            </section>
          )}

          <section className={styles.panel} aria-labelledby="incident-details">
            <h2 id="incident-details" className={styles.panelTitle}>
              {t.marketing.details}
            </h2>
            <dl className={styles.details}>
              <dt>{t.marketing.project}</dt>
              <dd>
                {incident.projectId && projects.some((project) => project.projectId === incident.projectId) ? (
                  <Link href={`/projects/${incident.projectId}`}>{incident.projectName}</Link>
                ) : (
                  (incident.projectName ?? t.marketing.noProject)
                )}
              </dd>
              <dt>{t.marketing.reporter}</dt>
              <dd>{incident.createdByName}</dd>
              <dt>{t.marketing.createdAt}</dt>
              <dd>{date(incident.createdAt)}</dd>
              <dt>{t.marketing.updatedAt}</dt>
              <dd>{date(incident.updatedAt)}</dd>
              {incident.resolvedAt && (
                <>
                  <dt>{t.marketing.resolvedAt}</dt>
                  <dd>{date(incident.resolvedAt)}</dd>
                </>
              )}
            </dl>
          </section>
        </aside>
      </div>

      {isEditing && <IncidentFormModal incident={incident} projects={projects} onClose={closeEdit} />}

      {isDeleting && (
        <Modal
          title={t.marketing.deleteTitle}
          onClose={closeDelete}
          footer={
            <>
              <button type="button" className={ui.secondaryButton} onClick={closeDelete}>
                {t.marketing.cancel}
              </button>
              <button type="button" className={ui.dangerButton} disabled={deleteBusy} onClick={deleteIncident}>
                {deleteBusy ? t.marketing.deleting : t.marketing.confirmDelete}
              </button>
            </>
          }
        >
          <p className={ui.hint}>{t.marketing.deleteText(incident.title)}</p>
          <p className={ui.hint}>{t.deletion.hint}</p>
          {deleteError && (
            <div className={ui.alertError} role="alert">
              {deleteError}
            </div>
          )}
        </Modal>
      )}

      {viewerIndex !== null && (
        <Lightbox images={gallery} index={viewerIndex} onIndexChange={setViewerIndex} onClose={closeViewer} />
      )}
    </section>
  );
}
