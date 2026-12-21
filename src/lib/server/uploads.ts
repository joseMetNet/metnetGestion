import "server-only";
import { getDictionary } from "@/i18n/server";
import { INCIDENT_IMAGE_MAX_BYTES, INCIDENT_MAX_IMAGES } from "@/lib/incident-validation";
import { detectImageType } from "@/lib/images";
import { ApiError } from "./api";
import type { UploadedImage } from "./marketing";

export async function readImages(form: FormData, field = "images"): Promise<UploadedImage[]> {
  const t = await getDictionary();
  const fail = (message: string): never => {
    throw new ApiError(400, message, { images: message });
  };
  const files = form.getAll(field).filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length > INCIDENT_MAX_IMAGES) fail(t.validation.imagesLimit(INCIDENT_MAX_IMAGES));

  const images: UploadedImage[] = [];
  for (const file of files) {
    if (file.size > INCIDENT_IMAGE_MAX_BYTES) fail(t.validation.imageTooLarge(file.name, INCIDENT_IMAGE_MAX_BYTES / 1024 / 1024));
    const data = Buffer.from(await file.arrayBuffer());
    const contentType = detectImageType(data);
    if (!contentType) fail(t.validation.imageType(file.name));
    else images.push({ fileName: file.name || "image", contentType, data });
  }
  return images;
}

export async function readForm(request: Request): Promise<FormData> {
  const form = await request.formData().catch(() => null);
  if (!form) throw new ApiError(400, (await getDictionary()).api.invalidForm);
  return form;
}
