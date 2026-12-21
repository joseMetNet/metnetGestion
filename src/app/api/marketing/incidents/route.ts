import { getDictionary } from "@/i18n/server";
import { validateIncident } from "@/lib/incident-validation";
import { ACCESS_EDIT } from "@/lib/permissions";
import { ApiError, respond } from "@/lib/server/api";
import { createIncident, getIncidents } from "@/lib/server/marketing";
import { readForm, readImages } from "@/lib/server/uploads";

export const dynamic = "force-dynamic";

const INCIDENT_FIELDS = ["title", "description", "priority", "projectId"];

export function GET() {
  return respond({ module: "Marketing" }, () => getIncidents());
}

export function POST(request: Request) {
  return respond(
    { module: "Marketing", level: ACCESS_EDIT },
    async (user) => {
      const t = await getDictionary();
      const form = await readForm(request);
      const fields = Object.fromEntries(INCIDENT_FIELDS.map((key) => [key, form.get(key)]));
      const result = validateIncident(fields, t.validation);
      if (!result.success) throw new ApiError(400, Object.values(result.errors).join(" "), result.errors);
      return createIncident(user, result.data, await readImages(form));
    },
    201,
  );
}
