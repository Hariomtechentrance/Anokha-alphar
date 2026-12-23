import { adminRoute, ok, readJson } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/settings";

export const PUT = adminRoute(async (req) => {
  updateSettings(await readJson(req));
  return ok({ settings: getSettings() });
});
