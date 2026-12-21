import { SettingsManager } from "@/components/settings/SettingsManager";
import { ACCESS_EDIT, canAccess } from "@/lib/permissions";
import { requireAccess } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireAccess("Settings");
  const settings = await getSettings();

  return <SettingsManager settings={settings} canEdit={canAccess(user.permissions, "Settings", ACCESS_EDIT)} />;
}
