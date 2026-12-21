import { getDictionary } from "@/i18n/server";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, parsePositiveInt, respond } from "@/lib/server/api";
import { addIncidentImages } from "@/lib/server/marketing";
import { readForm, readImages } from "@/lib/server/uploads";

export function POST(request: Request, { params }: RouteContext<"/api/marketing/incidents/[id]/images">) {
  return respond(
    { module: "Marketing", level: ACCESS_EDIT },
    async (user) => {
      const incidentId = await parsePositiveInt((await params).id, "id");
      const images = await readImages(await readForm(request));
      if (images.length === 0) throw new ApiError(400, (await getDictionary()).validation.imagesRequired);
      return addIncidentImages(user, incidentId, images);
    },
    201,
  );
}
