import { detectImageType } from "@/lib/images";

export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MAX_MB = ATTACHMENT_MAX_BYTES / 1024 / 1024;
export const ATTACHMENTS_PER_TASK = 10;
export const ATTACHMENT_NAME_MAX_LENGTH = 255;
export const ATTACHMENT_SNIFF_BYTES = 8192;

const ZIP_TYPES: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};

const LEGACY_OFFICE_TYPES: Record<string, string> = {
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
};

const TEXT_TYPES: Record<string, string> = {
  txt: "text/plain",
  csv: "text/csv",
};

export const ATTACHMENT_EXTENSIONS = [
  "png", "jpg", "jpeg", "webp", "gif", "pdf",
  ...Object.keys(ZIP_TYPES),
  ...Object.keys(LEGACY_OFFICE_TYPES),
  ...Object.keys(TEXT_TYPES),
];

export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(",");

export type AttachmentKind = "image" | "pdf" | "document" | "spreadsheet" | "presentation" | "archive" | "text";

export interface TaskAttachment {
  attachmentId: number;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string | null;
  uploadedAt: string;
  canDelete: boolean;
}

export interface TaskAttachmentList {
  attachments: TaskAttachment[];
  canAttach: boolean;
}

function getExtension(fileName: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(fileName.trim());
  return match ? match[1].toLowerCase() : "";
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.length >= ATTACHMENT_SNIFF_BYTES ? trimPartialChar(bytes) : bytes);
    return true;
  } catch {
    return false;
  }
}

function trimPartialChar(bytes: Uint8Array): Uint8Array {
  let end = bytes.length;
  let back = 0;
  while (back < 3 && end > 0 && (bytes[end - 1] & 0xc0) === 0x80) {
    end--;
    back++;
  }
  if (end > 0 && bytes[end - 1] >= 0xc0) end--;
  return bytes.subarray(0, end);
}

export function detectAttachmentType(fileName: string, bytes: Uint8Array): string | null {
  const extension = getExtension(fileName);
  const image = detectImageType(bytes);
  if (image) return image;
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) return ZIP_TYPES[extension] ?? null;
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return LEGACY_OFFICE_TYPES[extension] ?? null;
  if (TEXT_TYPES[extension] && isText(bytes)) return TEXT_TYPES[extension];
  return null;
}

export function getAttachmentKind(contentType: string): AttachmentKind {
  if (contentType.startsWith("image/")) return "image";
  if (contentType === "application/pdf") return "pdf";
  if (contentType.includes("word")) return "document";
  if (contentType.includes("sheet") || contentType.includes("excel") || contentType === "text/csv") return "spreadsheet";
  if (contentType.includes("presentation") || contentType.includes("powerpoint")) return "presentation";
  if (contentType === "application/zip") return "archive";
  return "text";
}

export function isInlineAttachment(contentType: string): boolean {
  const kind = getAttachmentKind(contentType);
  return kind === "image" || kind === "pdf";
}

export function formatFileSize(bytes: number, locale: string): string {
  if (bytes < 1024) return `${bytes} B`;
  const format = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  if (bytes < 1024 * 1024) return `${format(bytes / 1024)} KB`;
  return `${format(bytes / 1024 / 1024)} MB`;
}
